/**
 * delivery-rest-stops — Express server
 *
 * This file starts a small web server that:
 *  1. Serves static files (HTML, CSS, JS) from the "public" folder
 *  2. Provides JSON APIs at GET /health, GET /api/stations, and GET /api/stations/nearby
 */

const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const STATIONS_PATH = path.join(__dirname, "data", "stations.json");

app.use(express.static(path.join(__dirname, "public")));

function readStations(callback) {
  fs.readFile(STATIONS_PATH, "utf8", (err, data) => {
    if (err) {
      console.error("Failed to read stations.json:", err.message);
      return callback(err);
    }

    try {
      callback(null, JSON.parse(data));
    } catch (parseErr) {
      console.error("Invalid JSON in stations.json:", parseErr.message);
      callback(parseErr);
    }
  });
}

/** Great-circle distance between two coordinates, in kilometres. */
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

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/stations/nearby", (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : null;

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: "Query params lat and lng are required numbers" });
  }

  readStations((err, stations) => {
    if (err) {
      return res.status(500).json({ error: "Could not load station data" });
    }

    const nearby = stations
      .map((station) => ({
        ...station,
        distanceKm: Math.round(distanceKm(lat, lng, station.lat, station.lng) * 10) / 10,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.json(limit && limit > 0 ? nearby.slice(0, limit) : nearby);
  });
});

app.get("/api/stations", (req, res) => {
  readStations((err, stations) => {
    if (err) {
      return res.status(500).json({ error: "Could not load station data" });
    }
    res.json(stations);
  });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser to see the map and station list.`);
});
