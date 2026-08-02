/**
 * 群聊聊天室 — Socket.IO 实时通讯
 */

const messagesEl = document.getElementById("chat-messages");
const onlineListEl = document.getElementById("online-list");
const onlineTitleEl = document.getElementById("online-title");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");

let socket = null;
let me = null;

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString(I18n.locale === "zh" ? "zh-CN" : "en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderMessage(msg) {
  const li = document.createElement("li");
  li.className = msg.type === "system" ? "chat-msg system" : "chat-msg";

  const meta = document.createElement("div");
  meta.className = "chat-meta";
  const who = msg.type === "system" ? I18n.t("chat.system") : msg.nickname;
  meta.textContent = `${who} · ${formatTime(msg.createdAt)}`;

  const body = document.createElement("div");
  body.className = "chat-text";
  body.textContent = msg.text;

  li.append(meta, body);
  return li;
}

function appendMessage(msg) {
  const placeholder = messagesEl.querySelector(".chat-placeholder");
  if (placeholder) placeholder.remove();
  messagesEl.appendChild(renderMessage(msg));
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderOnlineUsers(users) {
  onlineListEl.replaceChildren();
  if (users.length === 0) {
    onlineTitleEl.textContent = I18n.t("chat.onlineEmpty");
    return;
  }
  onlineTitleEl.textContent = I18n.t("chat.online", users.length);
  users.forEach((name) => {
    const li = document.createElement("li");
    li.textContent = name;
    onlineListEl.appendChild(li);
  });
}

async function loadHistory() {
  const response = await fetch("/api/chat/messages");
  if (!response.ok) {
    if (response.status === 401) {
      window.location.href = "/register";
      return;
    }
    throw new Error("加载聊天记录失败");
  }
  const messages = await response.json();
  messagesEl.replaceChildren();
  if (messages.length === 0) {
    const empty = document.createElement("li");
    empty.className = "chat-placeholder";
    empty.dataset.i18n = "chat.empty";
    empty.textContent = I18n.t("chat.empty");
    messagesEl.appendChild(empty);
    return;
  }
  messages.forEach(appendMessage);
}

function connectSocket() {
  socket = io();

  socket.on("chat:message", (msg) => {
    appendMessage(msg);
  });

  socket.on("users:online", (users) => {
    renderOnlineUsers(users);
  });
}

async function init() {
  await I18n.load();
  I18n.apply();
  I18n.bindLangButtons(async () => {
    I18n.apply();
    const users = [...onlineListEl.querySelectorAll("li")].map((li) => li.textContent);
    renderOnlineUsers(users);
  });

  me = await fetch("/api/me").then((r) => r.json());
  if (!me.loggedIn) {
    window.location.href = "/register";
    return;
  }

  await loadHistory();
  connectSocket();
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text || !socket) return;
  socket.emit("chat:send", { text });
  chatInput.value = "";
});

init();
