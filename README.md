# Delivery Rest Stops

A beginner-friendly web app that shows delivery driver rest stops on an interactive map of Shanghai.

Built with **Node.js**, **Express**, plain **HTML/CSS/JavaScript**, and **Leaflet** (map library).

## What it does

- Serves a web page with a map centred on Shanghai
- Loads rest-stop data from a JSON file via a simple API
- Displays markers on the map; click a marker to see name, address, opening hours, and amenities

## Project structure

```
delivery-rest-stops/
├── server.js           # Express backend (API + static files)
├── package.json        # Project metadata and dependencies
├── data/
│   └── stations.json   # Sample rest-stop data (3 Shanghai locations)
├── public/             # Frontend files served to the browser
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) (version 18 or later recommended)
- npm (comes with Node.js)

## Install

1. Open a terminal and go to the project folder:

   ```bash
   cd delivery-rest-stops
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

## Run

Start the server:

```bash
npm start
```

You should see:

```
Server running at http://localhost:3000
Open http://localhost:3000 in your browser to see the map.
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## API

| Method | Path           | Description                          |
|--------|----------------|--------------------------------------|
| GET    | `/api/stations` | Returns all rest-stop entries as JSON |

Example response:

```json
[
  {
    "id": 1,
    "name": "Pudong Driver Rest Hub",
    "address": "No. 88 Century Avenue, Pudong New Area, Shanghai",
    "lat": 31.2304,
    "lng": 121.5057,
    "openingHours": "24 hours",
    "amenities": ["Restrooms", "Hot water", "Phone charging", "Microwave"]
  }
]
```

## Customising stations

Edit `data/stations.json` to add, remove, or change rest stops. Each station needs:

- `id` — unique number
- `name` — display name
- `address` — street address
- `lat` / `lng` — coordinates (use [OpenStreetMap](https://www.openstreetmap.org/) to find them)
- `openingHours` — e.g. `"24 hours"` or `"9:00 AM – 6:00 PM"`
- `amenities` — array of strings, e.g. `["Restrooms", "Wi-Fi"]`

Restart the server after changing the JSON file (or just refresh the page — the API reads the file on each request).

## Troubleshooting

- **Blank map** — Check the browser console (F12) for errors. Make sure you have internet access (Leaflet tiles load from a CDN).
- **"Could not load station data"** — Confirm the server is running with `npm start` and that `data/stations.json` exists.
- **Port already in use** — Run on a different port: `PORT=3001 npm start`

## License

MIT
