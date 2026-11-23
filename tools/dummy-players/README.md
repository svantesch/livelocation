# Dummy-Spieler

Legt Test-Spieler über die REST-API des Servers an und bewegt sie zu Fuß um Orte in Schleswig-Holstein (Kiel, Lübeck, Flensburg, Husum, Sylt, Fehmarn …). Server und Frontend werden dafür nicht verändert.

## Start

Der Server muss laufen (`cd server && npm run dev`).

```sh
cd tools/dummy-players
npm install
npm start                          # 5 Dummies, einer davon verstummt
npm start -- --count 10 --inactive 3
npm start -- --center 54.3233,10.1228 --radius 300   # alle um einen Punkt, z. B. nahe dem eigenen Standort
```

Mit Ctrl+C werden alle Dummies vom Server entfernt.

## Optionen

| Option | Standard | Bedeutung |
|---|---|---|
| `--url` | `http://localhost:3000` | Adresse des Servers |
| `--count` | 5 | Anzahl Dummies |
| `--inactive` | 1 | davon senden so viele nur 3 Positionen und werden dann nach 30 s als „Inaktiv“ angezeigt |
| `--center` | – | `lat,lng`: alle um diesen Punkt statt verteilt über Schleswig-Holstein |
| `--radius` | 400 | Bewegungsradius um den Startort in Metern |
| `--interval` | 2000 | Sendeabstand in Millisekunden |

## Verhalten

- Jeder Dummy startet in einem anderen Ort (erst wenn alle 25 Orte vergeben sind, doppelt) und läuft im Radius um die Ortsmitte, mit 0,8 bis 1,8 m/s und einer Genauigkeit von 5 bis 25 m.
- Startet der Server neu, treten die Dummies automatisch wieder bei.
- Ist der Server nicht erreichbar, versucht es das Skript beim nächsten Takt erneut.
