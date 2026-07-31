/**
 * Smoke tests for Iteration 1 — run against a live server.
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

  // /health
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

  // /api/stations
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
        if (!first.name || !first.address) {
          failures.push("/api/stations items must include name and address");
        }
      }
    }
  } catch (err) {
    failures.push(`/api/stations request failed: ${err.message}`);
  }

  // / (HTML page)
  try {
    const { response, body } = await request("/");
    if (response.status !== 200) {
      failures.push(`/ returned ${response.status}, expected 200`);
    } else if (!body.includes('id="station-list"')) {
      failures.push('/ HTML does not contain id="station-list"');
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
