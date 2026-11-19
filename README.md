# livelocation

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

## API (Ordner `server/`)

Express-Server mit REST-Schnittstelle. Spielerdaten liegen nur im Arbeitsspeicher und sind nach einem Neustart weg.

```sh
cd server
npm install
npm run dev    # Entwicklung, Port 3000 (PORT überschreibt den Port)
```

Im Entwicklungsmodus leitet der Vite-Dev-Server `/api` an `http://localhost:3000` weiter.

### Koordinaten und Einheiten

Ein Spieler hat die Form `{ id, name, position, joinedAt }`. `position` ist `null`, solange noch keine Position gesendet wurde, sonst `{ lat, lng, speed, heading, accuracy, timestamp }`.

Alle Koordinaten sind WGS84 (EPSG:4326) in Dezimalgrad, Felder `lat` und `lng`. `speed` in Metern pro Sekunde, `heading` in Grad (0 bis 360, 0 = Norden), `accuracy` in Metern, `timestamp` als Unix-Zeit in Millisekunden (Zeitpunkt, zu dem die Position auf dem Server eintraf). Fehlende Werte sind `null`. OpenLayers erwartet `[lng, lat]` in EPSG:3857, die Umrechnung erfolgt im Frontend mit `fromLonLat`.

### REST

| Methode | Pfad | Beschreibung |
|---|---|---|
| GET | `/api/players` | Liste aller Spieler, Header `X-Player-Id` nötig (siehe unten) |
| POST | `/api/players` | Beitreten, Body `{ "name": "Anna" }` (1 bis 30 Zeichen), Antwort 201 mit Spieler und `id` |
| GET | `/api/players/:id` | Ein Spieler, Header `X-Player-Id` nötig (siehe unten) |
| PUT | `/api/players/:id/position` | Body `{ "lat", "lng", "speed"?, "heading"?, "accuracy"? }`, den `timestamp` setzt der Server |
| DELETE | `/api/players/:id` | Spiel verlassen, Antwort 204 |

Fehler kommen als JSON `{ "error": "..." }` mit Status 400 (ungültige Daten), 403 (Position wird nicht geteilt) oder 404 (unbekannt).

**Nur wer seine Position teilt, sieht andere.** Die beiden `GET`-Endpunkte erwarten den Header `X-Player-Id` mit der eigenen `id`. Ohne diesen Header, mit unbekannter `id` oder wenn die letzte eigene Position älter als 30 Sekunden ist (oder noch keine gesendet wurde), antwortet der Server mit 403.
Spieler, deren letzte Messung (ohne Position: der Beitritt) älter als 10 Minuten ist, werden automatisch entfernt.

### Live-Aktualisierung

Es gibt keinen WebSocket. Der Client fragt `GET /api/players` regelmäßig ab (z. B. jede Sekunde) und ersetzt seine Spielerliste durch die Antwort. Die eigene Position sendet er per `PUT`, und zwar vor der ersten Abfrage und danach mindestens alle 15 Sekunden (auch wenn er still steht, dann die letzte bekannte Position erneut), sonst verliert er den Zugriff.
