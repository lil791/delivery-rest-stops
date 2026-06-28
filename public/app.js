/**
 * Frontend logic for the Shanghai rest-stops map.
 *
 * Steps:
 *  1. Create a Leaflet map centred on Shanghai
 *  2. Fetch station data from our Express API
 *  3. Add a marker (with popup) for each station
 */

// Shanghai city centre coordinates [latitude, longitude]
const SHANGHAI_CENTER = [31.2304, 121.4737];
const DEFAULT_ZOOM = 11;

// Grab references to DOM elements we will update
const statusEl = document.getElementById("status");

/**
 * Build the HTML string shown inside a marker popup.
 */
function buildPopupContent(station) {
  // Join amenities array into a bullet list
  const amenitiesList = station.amenities
    .map((item) => `<li>${item}</li>`)
    .join("");

  return `
    <div class="popup-title">${station.name}</div>
    <div class="popup-section"><strong>Address:</strong> ${station.address}</div>
    <div class="popup-section"><strong>Hours:</strong> ${station.openingHours}</div>
    <div class="popup-section">
      <strong>Amenities:</strong>
      <ul class="popup-amenities">${amenitiesList}</ul>
    </div>
  `;
}

/**
 * Initialise the map and load stations from the API.
 */
async function initMap() {
  // Step 1 — create the map and add OpenStreetMap tiles
  const map = L.map("map").setView(SHANGHAI_CENTER, DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);

  // Step 2 — fetch station data from our backend
  try {
    const response = await fetch("/api/stations");

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const stations = await response.json();

    // Step 3 — add one marker per station
    stations.forEach((station) => {
      const marker = L.marker([station.lat, station.lng]).addTo(map);
      marker.bindPopup(buildPopupContent(station));
    });

    // Update the status message
    statusEl.textContent = `${stations.length} rest stop(s) loaded. Click a marker for details.`;
  } catch (error) {
    console.error("Failed to load stations:", error);
    statusEl.textContent = "Could not load station data. Is the server running?";
    statusEl.classList.add("error");
  }
}

// Run when the page has finished loading
initMap();
