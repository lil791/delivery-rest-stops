/**
 * Iteration 2 — Leaflet map with markers and nearby search via /api/stations/nearby.
 */

const SHANGHAI_CENTER = [31.2304, 121.4737];
const DEFAULT_ZOOM = 11;

const statusEl = document.getElementById("status");
const listEl = document.getElementById("station-list");
const nearbyBtn = document.getElementById("nearby-btn");
const showAllBtn = document.getElementById("show-all-btn");

const map = L.map("map").setView(SHANGHAI_CENTER, DEFAULT_ZOOM);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
}).addTo(map);

const markersById = new Map();
let userMarker = null;
let allStations = [];

function buildPopupContent(station) {
  const amenities = (station.amenities || [])
    .map((item) => `<li>${item}</li>`)
    .join("");
  const distanceLine =
    station.distanceKm != null
      ? `<div class="popup-section"><strong>Distance:</strong> ${station.distanceKm} km</div>`
      : "";

  return `
    <div class="popup-title">${station.name}</div>
    <div class="popup-section"><strong>Address:</strong> ${station.address}</div>
    <div class="popup-section"><strong>Hours:</strong> ${station.openingHours}</div>
    ${distanceLine}
    <div class="popup-section">
      <strong>Amenities:</strong>
      <ul class="popup-amenities">${amenities}</ul>
    </div>
  `;
}

function upsertMarker(station) {
  const existing = markersById.get(station.id);
  const popup = buildPopupContent(station);

  if (existing) {
    existing.setPopupContent(popup);
    return existing;
  }

  const marker = L.marker([station.lat, station.lng])
    .addTo(map)
    .bindPopup(popup);
  markersById.set(station.id, marker);
  return marker;
}

function renderStation(station) {
  const item = document.createElement("li");
  item.className = "station-item";
  item.dataset.stationId = String(station.id);

  const name = document.createElement("h2");
  name.className = "station-name";
  name.textContent = station.name;

  const address = document.createElement("p");
  address.className = "station-address";
  address.textContent = station.address;

  item.append(name, address);

  if (station.distanceKm != null) {
    const distance = document.createElement("p");
    distance.className = "station-distance";
    distance.textContent = `${station.distanceKm} km away`;
    item.append(distance);
  }

  item.addEventListener("click", () => {
    const marker = markersById.get(station.id);
    if (!marker) return;
    map.setView(marker.getLatLng(), 14);
    marker.openPopup();
  });

  return item;
}

function renderList(stations) {
  listEl.replaceChildren(...stations.map(renderStation));
}

function fitMapToStations(stations) {
  if (stations.length === 0) return;
  const bounds = L.latLngBounds(stations.map((s) => [s.lat, s.lng]));
  map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

async function loadAllStations() {
  const response = await fetch("/api/stations");
  if (!response.ok) {
    throw new Error(`Server returned ${response.status}`);
  }
  return response.json();
}

async function loadNearbyStations(lat, lng) {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  const response = await fetch(`/api/stations/nearby?${params}`);
  if (!response.ok) {
    throw new Error(`Server returned ${response.status}`);
  }
  return response.json();
}

function showUserLocation(lat, lng) {
  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
  } else {
    userMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#1565c0",
      fillColor: "#42a5f5",
      fillOpacity: 0.9,
      weight: 2,
    })
      .addTo(map)
      .bindPopup("Your location");
  }
}

async function init() {
  try {
    allStations = await loadAllStations();
    allStations.forEach(upsertMarker);
    renderList(allStations);
    fitMapToStations(allStations);
    setStatus(`${allStations.length} rest stop(s) loaded. Click a marker or list item for details.`);
  } catch (error) {
    console.error("Failed to load stations:", error);
    renderList([]);
    setStatus("Could not load station data. Is the server running?", true);
  }
}

nearbyBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Geolocation is not supported in this browser.", true);
    return;
  }

  nearbyBtn.disabled = true;
  setStatus("Getting your location…");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const { latitude, longitude } = position.coords;
        showUserLocation(latitude, longitude);

        const nearby = await loadNearbyStations(latitude, longitude);
        nearby.forEach(upsertMarker);
        renderList(nearby);
        fitMapToStations(nearby);
        showAllBtn.hidden = false;
        setStatus(`Showing ${nearby.length} stop(s) sorted by distance from you.`);
      } catch (error) {
        console.error("Nearby search failed:", error);
        setStatus("Could not load nearby stops. Please try again.", true);
      } finally {
        nearbyBtn.disabled = false;
      }
    },
    (error) => {
      nearbyBtn.disabled = false;
      const message =
        error.code === error.PERMISSION_DENIED
          ? "Location permission denied. Allow location access to find nearby stops."
          : "Could not determine your location. Please try again.";
      setStatus(message, true);
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

showAllBtn.addEventListener("click", () => {
  renderList(allStations);
  fitMapToStations(allStations);
  showAllBtn.hidden = true;
  setStatus(`${allStations.length} rest stop(s) loaded. Click a marker or list item for details.`);
});

init();
