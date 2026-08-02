/**
 * delivery-rest-stops — Express 服务端
 * 集成：i18n、session、Socket.IO 群聊、multer 图片上传、JSON 持久化
 */

const express = require("express");
const http = require("http");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const cookieParser = require("cookie-parser");
const session = require("express-session");
const multer = require("multer");
const { Server } = require("socket.io");
const i18n = require("i18n");
const { readJson, writeJson } = require("./lib/jsonStore");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const SUPPORTED_LOCALES = ["zh", "en"];
const GLOBAL_ROOM = "public-riders";

const STATIONS_PATH = path.join(__dirname, "data", "stations.json");
const USERS_PATH = path.join(__dirname, "data", "users.json");
const CHAT_PATH = path.join(__dirname, "data", "chat-messages.json");
const REPORTS_PATH = path.join(__dirname, "data", "reports.json");
const UPLOADS_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// ── i18n 配置（默认中文） ─────────────────────────────────────────────────────
i18n.configure({
  locales: SUPPORTED_LOCALES,
  defaultLocale: "zh",
  cookie: "locale",
  directory: path.join(__dirname, "locales"),
  updateFiles: false,
  autoReload: true,
});

const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || "delivery-rest-stops-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 },
});

// ── 中间件 ───────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());
app.use(i18n.init);
app.use(sessionMiddleware);

app.use((req, res, next) => {
  const cookieLocale = req.cookies?.locale;
  const locale = SUPPORTED_LOCALES.includes(cookieLocale) ? cookieLocale : "zh";
  req.setLocale(locale);
  res.setLocale(locale);
  if (!cookieLocale) {
    res.cookie("locale", "zh", { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false });
  }
  next();
});

app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, "public")));

// Socket.IO 共享 session
io.engine.use((req, res, next) => {
  sessionMiddleware(req, res, next);
});

// ── 在线用户（内存态，用于实时列表） ─────────────────────────────────────────
const onlineUsers = new Map();

function requireAuthPage(req, res, next) {
  if (!req.session?.userId) {
    return res.redirect("/register");
  }
  next();
}

function requireAuthApi(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: req.__("error.unauthorized") });
  }
  next();
}

function readStations(callback) {
  fs.readFile(STATIONS_PATH, "utf8", (err, data) => {
    if (err) {
      console.error("读取 stations.json 失败:", err.message);
      return callback(err);
    }
    try {
      callback(null, JSON.parse(data));
    } catch (parseErr) {
      console.error("stations.json 格式错误:", parseErr.message);
      callback(parseErr);
    }
  });
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function localizeStation(station, req) {
  const id = station.id;
  return {
    ...station,
    name: req.__(`station.${id}.name`),
    address: req.__(`station.${id}.address`),
  };
}

function localizeStations(stations, req) {
  return stations.map((station) => localizeStation(station, req));
}

function localizeReport(report, req) {
  const name =
    report.stationId != null
      ? req.__(`station.${report.stationId}.name`)
      : report.name;
  const address =
    report.stationId != null
      ? req.__(`station.${report.stationId}.address`)
      : report.address;
  return {
    ...report,
    name,
    address,
    statusLabel: req.__(`report.status.${report.status}`),
  };
}

function addChatMessage(message) {
  const messages = readJson(CHAT_PATH, []);
  messages.push(message);
  if (messages.length > 500) {
    messages.splice(0, messages.length - 500);
  }
  writeJson(CHAT_PATH, messages);
  return message;
}

function broadcastOnlineUsers() {
  const users = [...new Set([...onlineUsers.values()])];
  io.to(GLOBAL_ROOM).emit("users:online", users);
}

// multer 图片上传配置
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || ".jpg";
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("only_image"));
    }
  },
});

// ── 页面路由 ─────────────────────────────────────────────────────────────────
app.get("/register", (req, res) => {
  if (req.session.userId) {
    return res.redirect("/chat");
  }
  res.sendFile(path.join(__dirname, "public", "register.html"));
});

app.get("/chat", requireAuthPage, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "chat.html"));
});

// ── API 路由 ─────────────────────────────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/locale", (req, res) => {
  const locale = req.getLocale();
  res.json({ locale, translations: i18n.getCatalog(locale) });
});

app.post("/api/locale/:lang", (req, res) => {
  const lang = req.params.lang;
  if (!SUPPORTED_LOCALES.includes(lang)) {
    return res.status(400).json({ error: res.__("error.unsupportedLocale") });
  }
  res.cookie("locale", lang, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false });
  req.setLocale(lang);
  res.setLocale(lang);
  res.json({ locale: lang, translations: i18n.getCatalog(lang) });
});

app.get("/api/me", (req, res) => {
  if (!req.session.userId) {
    return res.json({ loggedIn: false });
  }
  res.json({
    loggedIn: true,
    userId: req.session.userId,
    nickname: req.session.nickname,
  });
});

app.post("/api/register", (req, res) => {
  const nickname = String(req.body.nickname || "").trim();
  if (!nickname || nickname.length < 2 || nickname.length > 20) {
    return res.status(400).json({ error: res.__("register.error.nickname") });
  }

  const users = readJson(USERS_PATH, []);
  const exists = users.some((u) => u.nickname === nickname);
  if (exists) {
    return res.status(400).json({ error: res.__("register.error.duplicate") });
  }

  const user = {
    id: crypto.randomUUID(),
    nickname,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  writeJson(USERS_PATH, users);

  req.session.userId = user.id;
  req.session.nickname = user.nickname;

  res.json({ ok: true, nickname: user.nickname });
});

app.get("/api/chat/messages", requireAuthApi, (req, res) => {
  res.json(readJson(CHAT_PATH, []));
});

app.get("/api/reports", (req, res) => {
  const reports = readJson(REPORTS_PATH, []);
  res.json(reports.map((r) => localizeReport(r, req)));
});

app.get("/api/reports/station/:stationId", (req, res) => {
  const stationId = parseInt(req.params.stationId, 10);
  const reports = readJson(REPORTS_PATH, []);
  const filtered = reports
    .filter((r) => r.stationId === stationId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((r) => localizeReport(r, req));
  res.json(filtered);
});

app.post("/api/reports", requireAuthApi, upload.single("photo"), (req, res) => {
  const stationId = parseInt(req.body.stationId, 10);
  const status = req.body.status;
  const note = String(req.body.note || "").trim();
  const allowedStatus = ["closed", "fault"];

  let stations;
  try {
    stations = JSON.parse(fs.readFileSync(STATIONS_PATH, "utf8"));
  } catch {
    return res.status(500).json({ error: res.__("error.loadFailed") });
  }

  const station = stations.find((s) => s.id === stationId);
  if (!station || !allowedStatus.includes(status)) {
    return res.status(400).json({ error: res.__("report.error.invalid") });
  }

  const stationName = req.__(`station.${station.id}.name`);
  const stationAddress = req.__(`station.${station.id}.address`);

  const report = {
    id: crypto.randomUUID(),
    userId: req.session.userId,
    nickname: req.session.nickname,
    stationId: station.id,
    lat: station.lat,
    lng: station.lng,
    name: stationName,
    address: stationAddress,
    status,
    note,
    photoUrl: req.file ? `/uploads/${req.file.filename}` : null,
    createdAt: new Date().toISOString(),
  };

  const reports = readJson(REPORTS_PATH, []);
  reports.push(report);
  writeJson(REPORTS_PATH, reports);

  const localized = localizeReport(report, req);

  // 群聊系统通知：XX骑手对【站点名称】提交状态反馈
  const notifyText = req.__("chat.notify.reportStation", req.session.nickname, stationName);
  const systemMsg = addChatMessage({
    id: crypto.randomUUID(),
    type: "system",
    nickname: "System",
    text: notifyText,
    createdAt: new Date().toISOString(),
  });

  io.to(GLOBAL_ROOM).emit("chat:message", systemMsg);
  io.to(GLOBAL_ROOM).emit("report:new", localized);

  res.json({ ok: true, report: localized });
});

app.use((err, req, res, next) => {
  if (err.message === "only_image") {
    return res.status(400).json({ error: req.__("report.error.photo") });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: req.__("report.error.photo") });
  }
  next(err);
});

app.get("/api/stations/nearby", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : null;

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: res.__("error.latLngRequired") });
  }

  readStations((err, stations) => {
    if (err) {
      return res.status(500).json({ error: res.__("error.loadFailed") });
    }

    const nearby = localizeStations(
      stations
        .map((station) => ({
          ...station,
          distanceKm: Math.round(distanceKm(lat, lng, station.lat, station.lng) * 10) / 10,
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm),
      req
    );

    res.json(limit && limit > 0 ? nearby.slice(0, limit) : nearby);
  });
});

app.get("/api/stations", (req, res) => {
  readStations((err, stations) => {
    if (err) {
      return res.status(500).json({ error: res.__("error.loadFailed") });
    }
    res.json(localizeStations(stations, req));
  });
});

// ── Socket.IO 群聊 ───────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  const sess = socket.request.session;
  if (!sess?.userId || !sess?.nickname) {
    socket.disconnect(true);
    return;
  }

  const nickname = sess.nickname;
  onlineUsers.set(socket.id, nickname);
  socket.join(GLOBAL_ROOM);
  broadcastOnlineUsers();

  socket.on("chat:send", (payload) => {
    const text = String(payload?.text || "").trim();
    if (!text) return;

    const message = addChatMessage({
      id: crypto.randomUUID(),
      type: "user",
      userId: sess.userId,
      nickname,
      text,
      createdAt: new Date().toISOString(),
    });

    io.to(GLOBAL_ROOM).emit("chat:message", message);
  });

  socket.on("disconnect", () => {
    onlineUsers.delete(socket.id);
    broadcastOnlineUsers();
  });
});

// ── 启动服务 ─────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`注册页: http://localhost:${PORT}/register`);
  console.log(`群聊页: http://localhost:${PORT}/chat`);
});
