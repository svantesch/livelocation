# Live Location

Web app for a location game: several players are outside at the same time and see each other live on a map. Selecting a player shows their details and outlines the area (state, district or municipality) they are in.

Course project at HAW Kiel, winter semester 2026/27 ([requirements](REQUIREMENTS.md)).

## Features

- Join with a name and share your location. Only players who share can see the others.
- Live map with moving markers; players close together are grouped into a numbered circle.
- Player list with details (municipality, coordinates, speed, accuracy).
- Area outline from a WFS query.
- Players are shown as inactive after 30 s without an update and removed after 10 min.
- Responsive (phone portrait/landscape, desktop) and fully keyboard and screen reader accessible.

**Stack:** Vue 3, TypeScript, Pinia, Vue Router, OpenLayers, Vite · Express 5 (Node.js) · shared types in `shared/`

## OGC web services

| Type | Service (BKG)                                                  | Used for                             |
| ---- | -------------------------------------------------------------- | ------------------------------------ |
| WMS  | [TopPlusOpen](https://sgx.geodatenzentrum.de/wms_topplus_open) | Base map                             |
| WFS  | [VG250](https://sgx.geodatenzentrum.de/wfs_vg250)              | State, municipality and area outline |

Data: © BKG (2026), [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0).

## Build and run

Requires Node.js 22.18+ and npm. Geolocation only works on `localhost` or over HTTPS.

```sh
git clone https://github.com/svantesch/livelocation.git
cd livelocation/client && npm install && npm run build
cd ../server && npm install && npm run build && npm start
```

Open http://localhost:3000 (port can be changed with `PORT`).

**Development:** run `npm run dev` in `server/` and in `client/`, then open http://localhost:5173.

**Test players:** with the server running, `cd tools/dummy-players && npm install && npm start` (see [options](tools/dummy-players/README.md)).

**Checks:** `npm run type-check` and `npm run lint` in `client/`.

## Accessibility

- Everything works with the keyboard. A skip link jumps to the map; there the arrow keys pan and `+`/`-` zoom. `Esc` closes the player details.
- Map markers are drawn on a canvas and can't be read by screen readers. The player list is the accessible alternative.
- Tested with NVDA in Chrome and with axe-core (light/dark mode, phone and desktop) without violations.
