/**
 * Iteration 1 — fetch stations from the API and render a simple list.
 */

const statusEl = document.getElementById("status");
const listEl = document.getElementById("station-list");

function renderStation(station) {
  const item = document.createElement("li");
  item.className = "station-item";

  const name = document.createElement("h2");
  name.className = "station-name";
  name.textContent = station.name;

  const address = document.createElement("p");
  address.className = "station-address";
  address.textContent = station.address;

  item.append(name, address);
  return item;
}

async function loadStations() {
  try {
    const response = await fetch("/api/stations");

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const stations = await response.json();
    listEl.replaceChildren(...stations.map(renderStation));

    statusEl.textContent = `${stations.length} rest stop(s) loaded.`;
    statusEl.classList.remove("error");
  } catch (error) {
    console.error("Failed to load stations:", error);
    listEl.replaceChildren();
    statusEl.textContent = "Could not load station data. Is the server running?";
    statusEl.classList.add("error");
  }
}

loadStations();
