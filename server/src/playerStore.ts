import { randomUUID } from "node:crypto";
import type { Player, PositionInput } from "../../shared/types.js";

/** Spieler ohne Aktivität in dieser Zeit werden entfernt. */
const PLAYER_TTL_MS = 10 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 30_000;
/** Wer länger keine Position gesendet hat, gilt nicht mehr als „teilt seine Position“. */
const SHARING_MAX_AGE_MS = 30_000;

const players = new Map<string, Player>();

export function listPlayers(): Player[] {
  return [...players.values()];
}

export function getPlayer(id: string): Player | undefined {
  return players.get(id);
}

/** Teilt der Spieler gerade seine Position, hat er also vor kurzem eine gesendet? */
export function isSharing(id: string | undefined): boolean {
  const position = id === undefined ? undefined : players.get(id)?.position;
  return position != null && Date.now() - position.timestamp <= SHARING_MAX_AGE_MS;
}

export function addPlayer(name: string): Player {
  const player: Player = {
    id: randomUUID(),
    name,
    position: null,
    joinedAt: Date.now(),
  };
  players.set(player.id, player);
  return player;
}

export function updatePosition(id: string, input: PositionInput): Player | undefined {
  const player = players.get(id);
  if (!player) {
    return undefined;
  }
  // Nur bekannte Felder übernehmen, fehlende Zusatzwerte werden null.
  player.position = {
    lat: input.lat,
    lng: input.lng,
    speed: input.speed ?? null,
    heading: input.heading ?? null,
    accuracy: input.accuracy ?? null,
    timestamp: Date.now(),
  };
  return player;
}

export function removePlayer(id: string): boolean {
  return players.delete(id);
}

function removeExpiredPlayers(): void {
  const limit = Date.now() - PLAYER_TTL_MS;
  for (const player of listPlayers()) {
    // Letzte Aktivität: Zeit der letzten Messung, sonst der Beitritt
    if ((player.position?.timestamp ?? player.joinedAt) < limit) {
      removePlayer(player.id);
    }
  }
}

export function startCleanup(): void {
  setInterval(removeExpiredPlayers, CLEANUP_INTERVAL_MS).unref();
}
