/**
 * 地图页 — Leaflet 休息站、附近搜索、卡片反馈、Socket 实时同步
 */

const SHANGHAI_CENTER = [31.2304, 121.4737];
const DEFAULT_ZOOM = 11;

const statusEl = document.getElementById("status");
const listEl = document.getElementById("station-list");
const nearbyBtn = document.getElementById("nearby-btn");
const showAllBtn = document.getElementById("show-all-btn");
const feedbackModal = document.getElementById("feedback-modal");
const feedbackBackdrop = document.getElementById("feedback-backdrop");
const feedbackForm = document.getElementById("feedback-form");
const feedbackCancel = document.getElementById("feedback-cancel");
const feedbackError = document.getElementById("feedback-error");
const feedbackStationId = document.getElementById("feedback-station-id");
const feedbackStationName = document.getElementById("feedback-station-name");
const feedbackStationAddress = document.getElementById("feedback-station-address");
const historyModal = document.getElementById("history-modal");
const historyBackdrop = document.getElementById("history-backdrop");
const historyClose = document.getElementById("history-close");
const historyStationName = document.getElementById("history-station-name");
const historyStationAddress = document.getElementById("history-station-address");
const historyCount = document.getElementById("history-count");
const historyList = document.getElementById("history-list");

let displayedStations = [];
let allStations = [];
let allReports = [];
let nearbyMode = false;
let lastNearbyCoords = null;
let lastStatus = { key: "status.loading", args: [], isError: false };
let selectedStation = null;
let historyStation = null;
let socket = null;
let loggedIn = false;

const t = (...args) => I18n.t(...args);

const map = L.map("map").setView(SHANGHAI_CENTER, DEFAULT_ZOOM);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
}).addTo(map);

const stationIconNormal = L.divIcon({
  className: "station-marker-icon",
  html: '<div class="station-marker-dot"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const officialMarkers = new Map();
let userMarker = null;

function getReportsForStation(stationId) {
  return allReports.filter((r) => r.stationId === stationId);
}

function stationHasFeedback(stationId) {
  return getReportsForStation(stationId).length > 0;
}

function buildStationIcon(stationId) {
  const count = getReportsForStation(stationId).length;
  if (count === 0) return stationIconNormal;

  const badge = count > 9 ? "9+" : String(count);
  return L.divIcon({
    className: "station-marker-icon",
    html: `<div class="marker-wrap">
      <div class="station-marker-dot station-marker-dot--feedback"></div>
      <span class="marker-corner-badge">${badge}</span>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString(I18n.locale === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function applyPageTranslations() {
  I18n.apply();
  setStatus(lastStatus.key, ...lastStatus.args, lastStatus.isError);
  if (selectedStation) {
    feedbackStationName.textContent = selectedStation.name;
    feedbackStationAddress.textContent = selectedStation.address;
  }
  if (historyStation && !historyModal.hidden) {
    renderHistoryList(historyStation);
  }
}

function buildOfficialPopup(station) {
  const amenities = (station.amenities || [])
    .map((item) => `<li>${item}</li>`)
    .join("");
  const distanceLine =
    station.distanceKm != null
      ? `<div class="popup-section"><strong>${t("popup.distance")}:</strong> ${station.distanceKm} ${t("popup.distanceUnit")}</div>`
      : "";
  const reportCount = getReportsForStation(station.id).length;
  const feedbackLine =
    reportCount > 0
      ? `<div class="popup-section popup-feedback-tag">${t("report.history.count", reportCount)}</div>`
      : "";

  return `
    <div class="popup-title official">${station.name}</div>
    <div class="popup-section"><strong>${t("popup.address")}:</strong> ${station.address}</div>
    <div class="popup-section"><strong>${t("popup.hours")}:</strong> ${station.openingHours}</div>
    ${distanceLine}
    ${feedbackLine}
    <div class="popup-section">
      <strong>${t("popup.amenities")}:</strong>
      <ul class="popup-amenities">${amenities}</ul>
    </div>
  `;
}

function upsertOfficialMarker(station) {
  const existing = officialMarkers.get(station.id);
  const popup = buildOfficialPopup(station);
  const icon = buildStationIcon(station.id);

  if (existing) {
    existing.setIcon(icon);
    existing.setPopupContent(popup);
    return existing;
  }

  const marker = L.marker([station.lat, station.lng], { icon })
    .addTo(map)
    .bindPopup(popup);
  officialMarkers.set(station.id, marker);
  return marker;
}

function refreshAllMarkers() {
  const stations = displayedStations.length ? displayedStations : allStations;
  stations.forEach(upsertOfficialMarker);
}

function renderStation(station) {
  const item = document.createElement("li");
  item.className = "station-item";
  if (stationHasFeedback(station.id)) {
    item.classList.add("has-feedback");
  }
  item.dataset.stationId = String(station.id);

  const nameRow = document.createElement("div");
  nameRow.className = "station-name-row";

  const name = document.createElement("h2");
  name.className = "station-name";
  name.textContent = station.name;

  if (stationHasFeedback(station.id)) {
    const badge = document.createElement("span");
    badge.className = "feedback-badge";
    badge.textContent = t("list.hasFeedback");
    nameRow.append(name, badge);
  } else {
    nameRow.append(name);
  }

  const address = document.createElement("p");
  address.className = "station-address";
  address.textContent = station.address;

  const actions = document.createElement("div");
  actions.className = "station-actions";

  const submitBtn = document.createElement("button");
  submitBtn.type = "button";
  submitBtn.className = "feedback-btn";
  submitBtn.textContent = t("btn.submitFeedback");
  submitBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openFeedbackModal(station);
  });

  const viewHistoryBtn = document.createElement("button");
  viewHistoryBtn.type = "button";
  viewHistoryBtn.className = "history-btn";
  viewHistoryBtn.textContent = t("btn.viewFeedback");
  viewHistoryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openHistoryModal(station);
  });

  actions.append(submitBtn, viewHistoryBtn);
  item.append(nameRow, address, actions);

  if (station.distanceKm != null) {
    const distance = document.createElement("p");
    distance.className = "station-distance";
    distance.textContent = t("list.distanceAway", station.distanceKm);
    item.insertBefore(distance, actions);
  }

  item.addEventListener("click", () => focusStation(station.id));

  return item;
}

function focusStation(stationId) {
  const marker = officialMarkers.get(stationId);
  if (!marker) return;
  map.setView(marker.getLatLng(), 14);
  marker.openPopup();
}

function renderList(stations) {
  displayedStations = stations;
  listEl.replaceChildren(...stations.map(renderStation));
}

function fitMapToStations(stations) {
  if (stations.length === 0) return;
  const bounds = L.latLngBounds(stations.map((s) => [s.lat, s.lng]));
  map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
}

function setStatus(key, ...rest) {
  let isError = false;
  let args = rest;
  if (rest.length && typeof rest[rest.length - 1] === "boolean") {
    isError = rest.pop();
  }
  lastStatus = { key, args, isError };
  statusEl.textContent = t(key, ...args);
  statusEl.classList.toggle("error", isError);
}

async function loadAllStations() {
  const response = await fetch("/api/stations");
  if (!response.ok) throw new Error(`Server returned ${response.status}`);
  return response.json();
}

async function loadNearbyStations(lat, lng) {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  const response = await fetch(`/api/stations/nearby?${params}`);
  if (!response.ok) throw new Error(`Server returned ${response.status}`);
  return response.json();
}

async function loadReports() {
  const response = await fetch("/api/reports");
  if (!response.ok) throw new Error("加载反馈数据失败");
  return response.json();
}

async function loadStationReports(stationId) {
  const response = await fetch(`/api/reports/station/${stationId}`);
  if (!response.ok) throw new Error("加载站点反馈失败");
  return response.json();
}

async function reloadLocalizedStations() {
  allStations = await loadAllStations();
  allReports = await loadReports();

  if (nearbyMode && lastNearbyCoords) {
    const nearby = await loadNearbyStations(lastNearbyCoords.lat, lastNearbyCoords.lng);
    nearby.forEach(upsertOfficialMarker);
    renderList(nearby);
    fitMapToStations(nearby);
    setStatus("status.nearbyShowing", nearby.length);
    return;
  }

  allStations.forEach(upsertOfficialMarker);
  renderList(allStations);
  fitMapToStations(allStations);
  setStatus("status.loaded", allStations.length);
}

function showUserLocation(lat, lng) {
  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
    userMarker.setPopupContent(t("popup.yourLocation"));
  } else {
    userMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#1565c0",
      fillColor: "#42a5f5",
      fillOpacity: 0.9,
      weight: 2,
    })
      .addTo(map)
      .bindPopup(t("popup.yourLocation"));
  }
}

async function ensureLoggedIn() {
  const me = await fetch("/api/me").then((r) => r.json());
  if (!me.loggedIn) {
    window.location.href = "/register";
    return false;
  }
  if (!loggedIn) {
    loggedIn = true;
    connectSocket();
  }
  return true;
}

function openFeedbackModal(station) {
  ensureLoggedIn().then((ok) => {
    if (!ok) return;
    selectedStation = station;
    feedbackError.hidden = true;
    feedbackForm.reset();
    feedbackStationId.value = String(station.id);
    feedbackStationName.textContent = station.name;
    feedbackStationAddress.textContent = station.address;
    feedbackModal.hidden = false;
  });
}

function closeFeedbackModal() {
  feedbackModal.hidden = true;
  selectedStation = null;
}

function renderHistoryItem(report) {
  const li = document.createElement("li");
  li.className = "history-item";

  const meta = document.createElement("div");
  meta.className = "history-item-meta";
  meta.innerHTML = `
    <span><strong>${t("report.history.rider")}:</strong> ${report.nickname}</span>
    <span><strong>${t("report.history.time")}:</strong> ${formatDateTime(report.createdAt)}</span>
  `;

  const status = document.createElement("p");
  status.className = "history-item-status";
  status.innerHTML = `<strong>${t("report.history.status")}:</strong> ${report.statusLabel || t(`report.status.${report.status}`)}`;

  const note = document.createElement("p");
  note.className = "history-item-note";
  note.innerHTML = `<strong>${t("report.history.note")}:</strong> ${report.note || t("report.history.noNote")}`;

  li.append(meta, status, note);

  if (report.photoUrl) {
    const photoWrap = document.createElement("div");
    photoWrap.className = "history-item-photo";
    photoWrap.innerHTML = `<strong>${t("report.history.photo")}:</strong>`;
    const img = document.createElement("img");
    img.src = report.photoUrl;
    img.alt = t("report.history.photo");
    photoWrap.append(img);
    li.append(photoWrap);
  } else {
    const noPhoto = document.createElement("p");
    noPhoto.className = "history-item-photo-empty";
    noPhoto.textContent = t("report.history.noPhoto");
    li.append(noPhoto);
  }

  return li;
}

async function renderHistoryList(station) {
  historyStationName.textContent = station.name;
  historyStationAddress.textContent = station.address;

  const reports = await loadStationReports(station.id);
  historyList.replaceChildren();

  if (reports.length === 0) {
    historyCount.textContent = t("report.history.empty");
    const empty = document.createElement("li");
    empty.className = "history-empty";
    empty.textContent = t("report.history.empty");
    historyList.append(empty);
    return;
  }

  historyCount.textContent = t("report.history.count", reports.length);
  reports.forEach((report) => historyList.append(renderHistoryItem(report)));
}

function openHistoryModal(station) {
  historyStation = station;
  historyModal.hidden = false;
  renderHistoryList(station).catch((err) => {
    console.error("加载反馈记录失败:", err);
    historyCount.textContent = t("report.error.failed");
  });
}

function closeHistoryModal() {
  historyModal.hidden = true;
  historyStation = null;
}

function handleNewReport(report) {
  if (allReports.some((r) => r.id === report.id)) return;
  allReports.push(report);
  refreshAllMarkers();
  renderList(displayedStations.length ? displayedStations : allStations);
  if (historyStation && historyStation.id === report.stationId && !historyModal.hidden) {
    renderHistoryList(historyStation);
  }
}

function connectSocket() {
  if (!loggedIn || socket) return;
  socket = io();
  socket.on("report:new", (report) => handleNewReport(report));
}

async function init() {
  try {
    await I18n.load();
    applyPageTranslations();
    I18n.bindLangButtons(async () => {
      applyPageTranslations();
      await reloadLocalizedStations();
    });

    const me = await fetch("/api/me").then((r) => r.json());
    loggedIn = me.loggedIn;
    if (loggedIn) connectSocket();

    allStations = await loadAllStations();
    allReports = await loadReports();
    allStations.forEach(upsertOfficialMarker);
    renderList(allStations);
    fitMapToStations(allStations);
    setStatus("status.loaded", allStations.length);
  } catch (error) {
    console.error("初始化失败:", error);
    renderList([]);
    setStatus("status.loadError", true);
  }
}

feedbackCancel.addEventListener("click", closeFeedbackModal);
feedbackBackdrop.addEventListener("click", closeFeedbackModal);
historyClose.addEventListener("click", closeHistoryModal);
historyBackdrop.addEventListener("click", closeHistoryModal);

feedbackForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  feedbackError.hidden = true;

  const formData = new FormData(feedbackForm);
  try {
    const response = await fetch("/api/reports", {
      method: "POST",
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) {
      feedbackError.textContent = data.error || t("report.error.failed");
      feedbackError.hidden = false;
      return;
    }
    handleNewReport(data.report);
    closeFeedbackModal();
    setStatus("report.success");
  } catch (err) {
    console.error("提交反馈失败:", err);
    feedbackError.textContent = t("report.error.failed");
    feedbackError.hidden = false;
  }
});

nearbyBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("status.geolocationUnsupported", true);
    return;
  }

  nearbyBtn.disabled = true;
  setStatus("status.gettingLocation");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const { latitude, longitude } = position.coords;
        showUserLocation(latitude, longitude);

        const nearby = await loadNearbyStations(latitude, longitude);
        nearbyMode = true;
        lastNearbyCoords = { lat: latitude, lng: longitude };
        nearby.forEach(upsertOfficialMarker);
        renderList(nearby);
        fitMapToStations(nearby);
        showAllBtn.hidden = false;
        setStatus("status.nearbyShowing", nearby.length);
      } catch (error) {
        console.error("附近搜索失败:", error);
        setStatus("status.nearbyError", true);
      } finally {
        nearbyBtn.disabled = false;
      }
    },
    (error) => {
      nearbyBtn.disabled = false;
      const key =
        error.code === error.PERMISSION_DENIED
          ? "status.permissionDenied"
          : "status.locationError";
      setStatus(key, true);
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

showAllBtn.addEventListener("click", async () => {
  nearbyMode = false;
  lastNearbyCoords = null;
  await reloadLocalizedStations();
  showAllBtn.hidden = true;
});

init();
