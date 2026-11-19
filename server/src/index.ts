import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { startCleanup } from "./playerStore.js";
import { playersRouter } from "./routes/players.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/players", playersRouter);

// Unbekannte API-Pfade liefern JSON statt der Frontend-Startseite.
app.use("/api", (_request, response) => {
  response.status(404).json({ error: "Nicht gefunden" });
});

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (typeof error === "object" && error !== null && "status" in error) {
    const { status } = error;
    if (typeof status === "number" && status >= 400 && status < 500) {
      response.status(status).json({ error: "Ungültige Anfrage" });
      return;
    }
  }
  next(error);
};
app.use(errorHandler);

// In Produktion liefert dieser Server auch das gebaute Frontend aus.
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(currentDir, "../../client/dist");

if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("/{*splat}", (_request, response) => {
    response.sendFile(path.join(clientDist, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`Server läuft auf http://localhost:${port}`);
});

startCleanup();
