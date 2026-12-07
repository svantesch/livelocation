/**
 * Beitritt im sessionStorage merken, damit Neuladen im selben Tab nicht zu einem neuen Spieler führt.
 * Ein neuer Tab startet ohne sessionStorage und damit als neuer Spieler.
 */

/** Gleiche Grenze wie die Aufräumregel des Servers (PLAYER_TTL_MS): danach kennt er das Token nicht mehr. */
const SESSION_MAX_AGE_MS = 10 * 60 * 1000
const SESSION_KEY = 'livelocation.session'
/** Bleibt auch nach Ablauf stehen, damit der Name beim erneuten Beitritt schon eingetragen ist. */
const NAME_KEY = 'livelocation.name'

export interface SavedSession {
	token: string
	ownId: string
	ownName: string
	/** Letzte Aktivität beim Server (Beitritt oder erfolgreicher Upload), Browser-Zeit in ms. */
	activeAt: number
}

// Zugriff kann werfen (z. B. gesperrter Speicher); ohne Speicher geht es eben ohne Wiederherstellung.
function read (key: string): string | null {
	try {
		return sessionStorage.getItem(key)
	} catch {
		return null
	}
}

function write (key: string, value: string | null): void {
	try {
		if (value === null) {
			sessionStorage.removeItem(key)
		} else {
			sessionStorage.setItem(key, value)
		}
	} catch {
		// nichts zu tun
	}
}

function isSavedSession (value: unknown): value is SavedSession {
	if (typeof value !== 'object' || value === null) {
		return false
	}
	const record = value as Record<string, unknown>
	return (
		typeof record.token === 'string' &&
		typeof record.ownId === 'string' &&
		typeof record.ownName === 'string' &&
		typeof record.activeAt === 'number'
	)
}

/** Gespeicherten Beitritt laden, wenn der Server ihn noch kennen kann. */
export function loadSession (): SavedSession | null {
	const raw = read(SESSION_KEY)
	if (raw === null) {
		return null
	}
	try {
		const parsed: unknown = JSON.parse(raw)
		if (isSavedSession(parsed) && Date.now() - parsed.activeAt < SESSION_MAX_AGE_MS) {
			return parsed
		}
	} catch {
		// kaputter Eintrag: wie keiner
	}
	write(SESSION_KEY, null)
	return null
}

export function saveSession (session: SavedSession): void {
	write(SESSION_KEY, JSON.stringify(session))
	write(NAME_KEY, session.ownName)
}

export function clearSession (): void {
	write(SESSION_KEY, null)
}

export function loadLastName (): string {
	return read(NAME_KEY) ?? ''
}
