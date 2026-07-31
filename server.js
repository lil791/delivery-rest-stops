/**
 * delivery-rest-stops — Express server
 *
 * This file starts a small web server that:
 *  1. Serves static files (HTML, CSS, JS) from the "public" folder
 *  2. Provides JSON APIs at GET /health and GET /api/stations
 */

const express = require("express");
const path = require("path");
const fs = require("fs");

// Create the Express application
const app = express();

// Port number — use 3000 by default, or whatever is in the PORT env variable
const PORT = process.env.PORT || 3000;

// ── Static files ─────────────────────────────────────────────────────────────
// Anything inside the "public" folder is served as-is.
// For example, public/index.html becomes available at http://localhost:3000/
app.use(express.static(path.join(__dirname, "public")));

// ── API routes ───────────────────────────────────────────────────────────────
// GET /health — simple liveness check for CI and monitoring
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// GET /api/stations — read stations.json and return it as JSON
app.get("/api/stations", (req, res) => {
  const filePath = path.join(__dirname, "data", "stations.json");

  // Read the file from disk (utf8 = plain text encoding)
  fs.readFile(filePath, "utf8", (err, data) => {
    if (err) {
      // If the file is missing or unreadable, send a 500 error
      console.error("Failed to read stations.json:", err.message);
      return res.status(500).json({ error: "Could not load station data" });
    }

    // Parse the JSON string into a JavaScript array/object, then send it
    try {
      const stations = JSON.parse(data);
      res.json(stations);
    } catch (parseErr) {
      console.error("Invalid JSON in stations.json:", parseErr.message);
      res.status(500).json({ error: "Station data is malformed" });
    }
  });
});

// ── Start the server ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser to see the station list.`);
});
