import { parseArgs } from 'node:util'
import type { JoinResponse, Player, PositionInput, Region } from '../../../shared/types.js'
import { PLACES } from './places.js'
import type { Place } from './places.js'
import { fetchRegion } from './region.js'

/**
 * Dummy-Spieler für LiveLocation: treten über die REST-API bei und laufen um Orte in Schleswig-Holstein.
 * Server und Frontend bleiben unverändert. Beenden mit Ctrl+C entfernt alle Dummies wieder.
 */

const HELP = `Dummy-Spieler für LiveLocation

Aufruf: npm start -- [Optionen]

  --url <url>          Server (Standard: http://localhost:3000)
  --count <n>          Anzahl Dummies (Standard: 5)
  --inactive <n>       davon verstummen so viele nach kurzer Zeit (Standard: 1)
  --center <lat,lng>   alle um diesen Punkt statt verteilt über Schleswig-Holstein
  --radius <m>         Bewegungsradius um den Startpunkt in Metern (Standard: 400)
  --interval <ms>      Sendeabstand in Millisekunden (Standard: 2000)
  --help               diese Hilfe

Beispiel: npm start -- --count 8 --inactive 2`

const NAMES = [
	'Bea', 'Carl', 'Dana', 'Emil', 'Frida', 'Gustav', 'Hanna', 'Ilias', 'Jule', 'Kalle', 'Lina', 'Mats',
	'Nele', 'Ole', 'Paula', 'Quentin', 'Rieke', 'Sönke', 'Tjark', 'Uta', 'Vito', 'Wiebke', 'Yara', 'Zoe',
]
/** So viele Positionen senden verstummende Dummies, bevor sie aufhören. */
const SILENT_AFTER_SENDS = 3
const REQUEST_TIMEOUT_MS = 5000
const METERS_PER_DEGREE = 111_320
const MIN_SPEED = 0.8
const MAX_SPEED = 1.8
/** Gebiet erst ab dieser Entfernung zur letzten Abfrage neu ermitteln (wie im Client). */
const REGION_MIN_MOVE_METERS = 100
/** Nach einem Fehler beim WFS frühestens so spät erneut fragen. */
const REGION_RETRY_AFTER_MS = 30_000

// ---- Optionen ----

interface Options {
	url: string
	count: number
	inactive: number
	center: Place | null
	radius: number
	interval: number
}

function fail(message: string): never {
	console.error(`Fehler: ${message}\n\n${HELP}`)
	process.exit(1)
}

function readInt(value: string | undefined, fallback: number, name: string, min: number): number {
	if (value === undefined) {
		return fallback
	}
	const parsed = Number(value)
	if (!Number.isInteger(parsed) || parsed < min) {
		fail(`--${name} muss eine ganze Zahl ab ${min} sein`)
	}
	return parsed
}

function readCenter(value: string | undefined): Place | null {
	if (value === undefined) {
		return null
	}
	const [lat, lng] = value.split(',').map(Number)
	if (lat === undefined || lng === undefined || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
		fail('--center erwartet "lat,lng", z. B. 54.32,10.12')
	}
	return { name: `${lat}, ${lng}`, lat, lng }
}

function parseCommandLine() {
	try {
		return parseArgs({
			options: {
				url: { type: 'string' },
				count: { type: 'string' },
				inactive: { type: 'string' },
				center: { type: 'string' },
				radius: { type: 'string' },
				interval: { type: 'string' },
				help: { type: 'boolean' },
			},
		}).values
	} catch (error) {
		fail(error instanceof Error ? error.message : String(error))
	}
}

function readOptions(): Options {
	const values = parseCommandLine()
	if (values.help) {
		console.log(HELP)
		process.exit(0)
	}
	const count = readInt(values.count, 5, 'count', 1)
	const inactive = readInt(values.inactive, 1, 'inactive', 0)
	if (inactive > count) {
		fail('--inactive darf nicht größer als --count sein')
	}
	return {
		url: (values.url ?? 'http://localhost:3000').replace(/\/$/, ''),
		count,
		inactive,
		center: readCenter(values.center),
		radius: readInt(values.radius, 400, 'radius', 10),
		interval: readInt(values.interval, 2000, 'interval', 250),
	}
}

// ---- API ----

class ApiError extends Error {
	readonly status: number

	constructor(status: number, message: string) {
		super(message)
		this.status = status
	}
}

async function request(url: string, init: RequestInit): Promise<Response> {
	const response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
	if (!response.ok) {
		const body: { error?: string } | null = await response.json().catch(() => null)
		throw new ApiError(response.status, body?.error ?? `HTTP ${response.status}`)
	}
	return response
}

function createApi(baseUrl: string): {
	join(name: string): Promise<JoinResponse>
	sendPosition(token: string, position: PositionInput): Promise<Player>
	leave(token: string): Promise<void>
} {
	const players = `${baseUrl}/api/players`
	return {
		async join(name) {
			const response = await request(players, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name }),
			})
			return (await response.json()) as JoinResponse
		},
		async sendPosition(token, position) {
			const response = await request(`${players}/me/position`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json', 'X-Player-Token': token },
				body: JSON.stringify(position),
			})
			return (await response.json()) as Player
		},
		async leave(token) {
			await request(`${players}/me`, { method: 'DELETE', headers: { 'X-Player-Token': token } })
		},
	}
}

// ---- Bewegung ----

interface Dummy {
	name: string
	home: Place
	lat: number
	lng: number
	/** Grad, 0 = Norden, im Uhrzeigersinn */
	heading: number
	/** Meter pro Sekunde */
	speed: number
	token: string | null
	/** Bundesland, Kreis, Gemeinde; wird mit jeder Position mitgeschickt */
	region: Region | null
	/** Wo das Gebiet zuletzt ermittelt wurde */
	regionAt: { lat: number; lng: number } | null
	regionBusy: boolean
	regionRetryAt: number
	sends: number
	/** Hört nach SILENT_AFTER_SENDS Positionen auf zu senden. */
	goesSilent: boolean
}

function random(min: number, max: number): number {
	return min + Math.random() * (max - min)
}

function toRadians(degrees: number): number {
	return (degrees * Math.PI) / 180
}

/** Versatz in Metern (Nord, Ost) zwischen zwei Punkten, für kurze Strecken genau genug. */
function offsetMeters(from: Place, to: { lat: number; lng: number }): { north: number; east: number } {
	return {
		north: (to.lat - from.lat) * METERS_PER_DEGREE,
		east: (to.lng - from.lng) * METERS_PER_DEGREE * Math.cos(toRadians(from.lat)),
	}
}

/** Punkt um `north`/`east` Meter verschoben. */
function moveBy(point: { lat: number; lng: number }, north: number, east: number): { lat: number; lng: number } {
	return {
		lat: point.lat + north / METERS_PER_DEGREE,
		lng: point.lng + east / (METERS_PER_DEGREE * Math.cos(toRadians(point.lat))),
	}
}

function createDummy(name: string, home: Place, radius: number, goesSilent: boolean): Dummy {
	// sqrt sorgt für gleichmäßige Verteilung in der Kreisfläche
	const distance = radius * Math.sqrt(Math.random())
	const angle = random(0, 2 * Math.PI)
	const start = moveBy(home, distance * Math.cos(angle), distance * Math.sin(angle))
	return {
		name,
		home,
		...start,
		heading: random(0, 360),
		speed: random(MIN_SPEED, MAX_SPEED),
		token: null,
		region: null,
		regionAt: null,
		regionBusy: false,
		regionRetryAt: 0,
		sends: 0,
		goesSilent,
	}
}

/** Zufallsgang: Richtung und Tempo schwanken leicht, außerhalb des Radius geht es zurück zur Mitte. */
function step(dummy: Dummy, seconds: number, radius: number): void {
	const { north, east } = offsetMeters(dummy.home, dummy)
	if (Math.hypot(north, east) > radius) {
		const towardHome = (Math.atan2(-east, -north) * 180) / Math.PI
		dummy.heading = towardHome + random(-20, 20)
	} else {
		dummy.heading += random(-25, 25)
	}
	dummy.heading = ((dummy.heading % 360) + 360) % 360
	dummy.speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, dummy.speed + random(-0.2, 0.2)))

	const distance = dummy.speed * seconds
	const next = moveBy(dummy, distance * Math.cos(toRadians(dummy.heading)), distance * Math.sin(toRadians(dummy.heading)))
	dummy.lat = next.lat
	dummy.lng = next.lng
}

// ---- Gebiet ----

/** Ergebnisse pro gerundeter Position (etwa 110 × 65 m), gemeinsam für alle Dummies. */
const regionCache = new Map<string, Region>()

function regionKey(dummy: Dummy): string {
	return `${dummy.lat.toFixed(3)},${dummy.lng.toFixed(3)}`
}

/**
 * Gebiet im Hintergrund nachziehen, nur bei merklicher Bewegung; die Meldung wartet nicht darauf
 * und schickt bis dahin das zuletzt bekannte Gebiet mit.
 */
async function refreshRegion(dummy: Dummy): Promise<void> {
	if (dummy.regionBusy || Date.now() < dummy.regionRetryAt) {
		return
	}
	if (dummy.regionAt) {
		const { north, east } = offsetMeters({ name: '', ...dummy.regionAt }, dummy)
		if (Math.hypot(north, east) < REGION_MIN_MOVE_METERS) {
			return
		}
	}
	const at = { lat: dummy.lat, lng: dummy.lng }
	const key = regionKey(dummy)
	let region = regionCache.get(key)
	if (!region) {
		dummy.regionBusy = true
		try {
			region = await fetchRegion(at.lat, at.lng)
			regionCache.set(key, region)
		} catch (error) {
			dummy.regionRetryAt = Date.now() + REGION_RETRY_AFTER_MS
			console.error(`${dummy.name}: Gebiet nicht ermittelbar (${error instanceof Error ? error.message : String(error)})`)
			return
		} finally {
			dummy.regionBusy = false
		}
	}
	if (dummy.region === null) {
		console.log(`${dummy.name}: Gemeinde ${region.municipality ?? '–'}, ${region.state ?? '–'}`)
	}
	dummy.region = region
	dummy.regionAt = at
}

// ---- Ablauf ----

function namesFor(count: number): string[] {
	return Array.from({ length: count }, (_, index) => {
		const base = NAMES[index % NAMES.length] ?? 'Dummy'
		const round = Math.floor(index / NAMES.length)
		return round === 0 ? base : `${base} ${round + 1}`
	})
}

/** Möglichst verschiedene Orte: gemischt, erst wenn alle vergeben sind, wiederholt. */
function homesFor(count: number, center: Place | null): Place[] {
	if (center) {
		return Array.from({ length: count }, () => center)
	}
	const shuffled = [...PLACES].sort(() => Math.random() - 0.5)
	return Array.from({ length: count }, (_, index) => shuffled[index % shuffled.length] ?? PLACES[0]!)
}

function isOffline(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status >= 500
}

async function main(): Promise<void> {
	const options = readOptions()
	const api = createApi(options.url)
	const names = namesFor(options.count)
	const homes = homesFor(options.count, options.center)
	// Die letzten `inactive` Dummies verstummen
	const dummies = names.map((name, index) =>
		createDummy(name, homes[index]!, options.radius, index >= options.count - options.inactive),
	)

	console.log(`${dummies.length} Dummies → ${options.url}, alle ${options.interval} ms, Radius ${options.radius} m`)
	for (const dummy of dummies) {
		const note = dummy.goesSilent ? `verstummt nach ${SILENT_AFTER_SENDS} Meldungen` : 'aktiv'
		console.log(`  ${dummy.name.padEnd(12)} ${dummy.home.name.padEnd(22)} ${note}`)
	}
	console.log('Beenden mit Ctrl+C (entfernt alle Dummies).\n')

	let online = true
	function reportOnline(next: boolean): void {
		if (next !== online) {
			online = next
			console.log(next ? 'Server wieder erreichbar.' : `Server nicht erreichbar (${options.url}), neuer Versuch läuft …`)
		}
	}

	async function update(dummy: Dummy): Promise<void> {
		if (dummy.goesSilent && dummy.sends >= SILENT_AFTER_SENDS) {
			return
		}
		step(dummy, options.interval / 1000, options.radius)
		void refreshRegion(dummy)
		try {
			if (dummy.token === null) {
				const joined = await api.join(dummy.name)
				dummy.token = joined.token
			}
			await api.sendPosition(dummy.token, {
				lat: dummy.lat,
				lng: dummy.lng,
				speed: dummy.speed,
				heading: dummy.heading,
				accuracy: Math.round(random(5, 25)),
				region: dummy.region,
			})
			dummy.sends++
			if (dummy.goesSilent && dummy.sends === SILENT_AFTER_SENDS) {
				console.log(`${dummy.name} sendet nicht mehr und wird nach 30 s inaktiv.`)
			}
			reportOnline(true)
		} catch (error) {
			if (error instanceof ApiError && error.status === 401) {
				// Server kennt das Token nicht mehr (Neustart): beim nächsten Takt neu beitreten
				console.log(`${dummy.name}: Token unbekannt, tritt neu bei.`)
				dummy.token = null
				dummy.sends = 0
			} else if (isOffline(error)) {
				reportOnline(false)
			} else {
				console.error(`${dummy.name}: ${error instanceof Error ? error.message : String(error)}`)
			}
		}
	}

	let running = false
	async function tick(): Promise<void> {
		// Langsamer Server: keinen zweiten Durchlauf starten, solange der erste läuft
		if (running) {
			return
		}
		running = true
		await Promise.all(dummies.map(update))
		running = false
	}

	await tick()
	const timer = setInterval(() => void tick(), options.interval)

	let stopping = false
	async function stop(): Promise<void> {
		if (stopping) {
			process.exit(1) // zweites Ctrl+C: sofort beenden
		}
		stopping = true
		clearInterval(timer)
		console.log('\nEntferne Dummies …')
		const results = await Promise.allSettled(
			dummies.flatMap((dummy) => (dummy.token === null ? [] : [api.leave(dummy.token)])),
		)
		const failed = results.filter((result) => result.status === 'rejected').length
		console.log(failed === 0 ? 'Fertig.' : `${failed} Dummies konnten nicht entfernt werden (der Server räumt sie nach 10 Min ab).`)
		process.exit(0)
	}
	process.on('SIGINT', () => void stop())
	process.on('SIGTERM', () => void stop())
}

void main()
