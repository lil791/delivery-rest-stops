/**
 * Smoke tests — run against a live server.
 * Usage: start the server first, then `npm test`
 */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

async function request(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  const body = await response.text();
  return { response, body };
}

async function run() {
  const failures = [];

  try {
    const { response, body } = await request("/health");
    if (response.status !== 200) {
      failures.push(`/health returned ${response.status}, expected 200`);
    } else {
      const data = JSON.parse(body);
      if (data.status !== "ok") {
        failures.push(`/health body.status was "${data.status}", expected "ok"`);
      }
    }
  } catch (err) {
    failures.push(`/health request failed: ${err.message}`);
  }

  try {
    const { response, body } = await request("/api/stations");
    if (response.status !== 200) {
      failures.push(`/api/stations returned ${response.status}, expected 200`);
    } else {
      const stations = JSON.parse(body);
      if (!Array.isArray(stations) || stations.length < 1) {
        failures.push("/api/stations did not return a non-empty array");
      } else {
        const first = stations[0];
        if (!first.name || !first.address || first.lat == null || first.lng == null) {
          failures.push("/api/stations items must include name, address, lat, and lng");
        }
      }
    }
  } catch (err) {
    failures.push(`/api/stations request failed: ${err.message}`);
  }

  try {
    const { response, body } = await request("/api/stations/nearby?lat=31.23&lng=121.47");
    if (response.status !== 200) {
      failures.push(`/api/stations/nearby returned ${response.status}, expected 200`);
    } else {
      const nearby = JSON.parse(body);
      if (!Array.isArray(nearby) || nearby.length < 1) {
        failures.push("/api/stations/nearby did not return a non-empty array");
      } else if (nearby[0].distanceKm == null) {
        failures.push("/api/stations/nearby items must include distanceKm");
      } else if (nearby[0].distanceKm > nearby[nearby.length - 1].distanceKm) {
        failures.push("/api/stations/nearby results must be sorted by distanceKm ascending");
      }
    }
  } catch (err) {
    failures.push(`/api/stations/nearby request failed: ${err.message}`);
  }

  try {
    const { response, body } = await request("/api/stations/nearby");
    if (response.status !== 400) {
      failures.push(`/api/stations/nearby without params returned ${response.status}, expected 400`);
    }
  } catch (err) {
    failures.push(`/api/stations/nearby validation request failed: ${err.message}`);
  }

  try {
    const { response, body } = await request("/");
    if (response.status !== 200) {
      failures.push(`/ returned ${response.status}, expected 200`);
    } else {
      if (!body.includes('id="station-list"')) {
        failures.push('/ HTML does not contain id="station-list"');
      }
      if (!body.includes('id="map"')) {
        failures.push('/ HTML does not contain id="map"');
      }
      if (!body.includes("leaflet")) {
        failures.push("/ HTML does not reference Leaflet");
      }
      if (!body.includes('id="nearby-btn"')) {
        failures.push('/ HTML does not contain id="nearby-btn"');
      }
    }
  } catch (err) {
    failures.push(`/ request failed: ${err.message}`);
  }

  if (failures.length > 0) {
    console.error("Smoke tests FAILED:");
    failures.forEach((msg) => console.error(`  - ${msg}`));
    process.exit(1);
  }

  console.log("Smoke tests passed.");
}

run();
