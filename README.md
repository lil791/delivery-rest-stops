# Delivery Rest Stops

A beginner-friendly web app that shows delivery driver rest stops in Shanghai.

Built with **Node.js**, **Express**, and plain **HTML/CSS/JavaScript**.

> **MVP Iteration 2** — Interactive map with markers and nearby search.

## What it does

- Serves a web page with an interactive map centred on Shanghai
- Loads rest-stop data from a JSON file via a simple API
- Displays markers on the map; click a marker to see name, address, hours, and amenities
- **Find nearby stops** uses your browser location and sorts results by distance

## Project structure

```
delivery-rest-stops/
├── server.js              # Express backend (API + static files)
├── package.json           # Project metadata and dependencies
├── scripts/
│   └── smoke-test.js      # CI smoke tests (run against live server)
├── .github/workflows/
│   └── ci.yml             # GitHub Actions CI pipeline
├── data/
│   └── stations.json      # Sample rest-stop data (3 Shanghai locations)
├── public/                # Frontend files served to the browser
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
Open http://localhost:3000 in your browser to see the map and station list.
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Test

With the server running in another terminal:

```bash
npm test
```

## API

| Method | Path                    | Description                          |
|--------|-------------------------|--------------------------------------|
| GET    | `/health`               | Liveness check — returns `{ "status": "ok" }` |
| GET    | `/api/stations`         | Returns all rest-stop entries as JSON |
| GET    | `/api/stations/nearby`  | Returns stops sorted by distance from `lat` and `lng` query params |

### Nearby search

```
GET /api/stations/nearby?lat=31.2304&lng=121.4737
```

Each item includes a `distanceKm` field. Optional `limit` caps how many results are returned:

```
GET /api/stations/nearby?lat=31.2304&lng=121.4737&limit=5
```

Example response for `/api/stations`:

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
- `lat` / `lng` — coordinates (used in a later iteration)
- `openingHours` — e.g. `"24 hours"` or `"9:00 AM – 6:00 PM"`
- `amenities` — array of strings, e.g. `["Restrooms", "Wi-Fi"]`

Refresh the page after changing the JSON file — the API reads the file on each request.

## Troubleshooting

- **"Could not load station data"** — Confirm the server is running with `npm start` and that `data/stations.json` exists.
- **Port already in use** — Run on a different port: `PORT=3001 npm start`

## License

MIT
