import type { Player, PositionInput, Region } from '@shared/types'

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { joinGame } from '@/api/players'
import { clearSession, loadSession, saveSession } from '@/utils/savedSession'

/** Ohne neue Meldung beim Server gilt ein Spieler danach als inaktiv (gleiche Grenze wie die Teilen-Regel des Servers). */
export const STALE_AFTER_MS = 30_000
const TICK_MS = 1000

/** Ein Eintrag der Spielerliste bzw. des Detail-Panels, fertig für die Anzeige. */
export interface PlayerEntry {
	id: string
	name: string
	isSelf: boolean
	live: boolean
	/** Millisekunden seit der letzten Meldung beim Server, `null` wenn unbekannt. */
	ageMs: number | null
	lat: number
	lng: number
	/** Meter pro Sekunde */
	speed: number | null
	/** Meter */
	accuracy: number | null
	/** Bundesland, Kreis, Gemeinde; `null`, solange unbekannt */
	region: Region | null
}

export const usePlayerStore = defineStore('player', () => {
	// Nach Neuladen im selben Tab den Beitritt übernehmen, solange der Server ihn noch kennen kann.
	// Kennt er ihn doch nicht mehr (Neustart), kommt beim ersten Senden 401 und forget() greift.
	const saved = loadSession()
	/** Eigene öffentliche id, zum Erkennen des eigenen Eintrags in `players`. */
	const ownId = ref<string | null>(saved?.ownId ?? null)
	/** Geheimes Token für alle Anfragen; wird nie angezeigt oder an andere weitergegeben. */
	const token = ref<string | null>(saved?.token ?? null)
	/** Eigener Anzeigename, für den eigenen Marker. */
	const ownName = ref<string | null>(saved?.ownName ?? null)
	/** Eigene Position direkt aus der Geolocation (aktueller als die Server-Kopie). */
	const ownPosition = ref<PositionInput | null>(null)
	/** Gebiet der eigenen Position (useOwnRegion), wird mit der Position mitgeschickt. */
	const ownRegion = ref<Region | null>(null)
	/** Server-Zeitstempel des letzten erfolgreichen eigenen Uploads. */
	const ownTimestamp = ref<number | null>(null)
	const players = ref<Player[]>([])
	/** Es kam schon mindestens eine Spielerliste vom Server. */
	const loaded = ref(false)
	/** Der Server schickt keine Daten, weil die eigene Position älter als 30 s ist (403). */
	const paused = ref(false)
	/** Der Server ist erreichbar. */
	const online = ref(true)

	// ---- Uhr ----
	// Ein computed rechnet nur neu, wenn sich reaktive Daten ändern; Date.now() ist nicht reaktiv.
	// Ohne diese Uhr bliebe ein Spieler, der aufhört zu senden, für immer „live“.
	const now = ref(Date.now())
	/** Server-Uhr minus Browser-Uhr, gemessen an der Antwort auf den eigenen Upload. */
	const clockOffset = ref(0)
	let timer: ReturnType<typeof setInterval> | undefined

	function startClock (): void {
		now.value = Date.now()
		timer ??= setInterval(() => {
			now.value = Date.now()
		}, TICK_MS)
	}

	function stopClock (): void {
		clearInterval(timer)
		timer = undefined
	}

	// Im Hintergrund nicht ticken, beim Zurückkommen sofort aktualisieren.
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') {
			stopClock()
		} else {
			startClock()
		}
	})
	if (document.visibilityState === 'visible') {
		startClock()
	}

	function ageOf (timestamp: number | null): number | null {
		return timestamp === null ? null : Math.max(0, now.value + clockOffset.value - timestamp)
	}

	function isFresh (age: number | null): boolean {
		return age !== null && age <= STALE_AFTER_MS
	}

	// ---- Abgeleitete Daten ----
	const selfEntry = computed<PlayerEntry | null>(() => {
		const position = ownPosition.value
		if (ownId.value === null || position === null) {
			return null
		}
		const age = ageOf(ownTimestamp.value)
		return {
			id: ownId.value,
			name: ownName.value ?? '',
			isSelf: true,
			live: isFresh(age),
			ageMs: age,
			lat: position.lat,
			lng: position.lng,
			speed: position.speed ?? null,
			accuracy: position.accuracy ?? null,
			region: ownRegion.value,
		}
	})

	/** Andere Spieler mit Position: erst live, dann inaktiv, jeweils alphabetisch, damit nichts springt. */
	const otherEntries = computed<PlayerEntry[]>(() =>
		players.value
			.flatMap((player): PlayerEntry[] => {
				if (player.position === null || player.id === ownId.value) {
					return []
				}
				const age = ageOf(player.position.timestamp)
				return [
					{
						id: player.id,
						name: player.name,
						isSelf: false,
						live: isFresh(age),
						ageMs: age,
						lat: player.position.lat,
						lng: player.position.lng,
						speed: player.position.speed,
						accuracy: player.position.accuracy,
						region: player.position.region,
					},
				]
			})
			.sort(
				(a, b) =>
					Number(b.live) - Number(a.live) ||
					a.name.localeCompare(b.name, 'en') ||
					a.id.localeCompare(b.id),
			),
	)

	/** Liste für die Anzeige: eigener Spieler zuerst. */
	const entries = computed<PlayerEntry[]>(() =>
		selfEntry.value ? [selfEntry.value, ...otherEntries.value] : otherEntries.value,
	)

	/** Zähler nur für die anderen. */
	const counts = computed(() => {
		const live = otherEntries.value.filter((entry) => entry.live).length
		return { live, inactive: otherEntries.value.length - live }
	})

	/** ids der anderen Spieler, die gerade als inaktiv gelten (für die Marker). */
	const staleIds = computed<ReadonlySet<string>>(
		() => new Set(otherEntries.value.filter((entry) => !entry.live).map((entry) => entry.id)),
	)

	function entryById (id: string): PlayerEntry | null {
		return entries.value.find((entry) => entry.id === id) ?? null
	}

	// ---- Aktionen ----
	/** Beitritt für das Neuladen merken, mit jetzt als letzter Aktivität. */
	function persist (): void {
		if (token.value !== null && ownId.value !== null && ownName.value !== null) {
			saveSession({
				token: token.value,
				ownId: ownId.value,
				ownName: ownName.value,
				activeAt: Date.now(),
			})
		}
	}

	async function join (name: string): Promise<void> {
		const joined = await joinGame(name)
		token.value = joined.token
		ownId.value = joined.player.id
		ownName.value = joined.player.name
		persist()
	}

	function setOwnPosition (position: PositionInput | null): void {
		ownPosition.value = position
	}

	function setOwnRegion (region: Region | null): void {
		ownRegion.value = region
	}

	/** Antwort auf den eigenen Upload: Zeitstempel merken und Uhrenversatz zum Server neu messen. */
	function recordOwnUpload (player: Player): void {
		if (player.position === null) {
			return
		}
		now.value = Date.now()
		clockOffset.value = player.position.timestamp - now.value
		ownTimestamp.value = player.position.timestamp
		// Der Server zählt die 10 Minuten ab der letzten Position, also hier verlängern.
		persist()
	}

	function receivePlayers (list: Player[]): void {
		players.value = list
		loaded.value = true
	}

	/** Beitritt verwerfen (z. B. Server kennt das Token nach einem Neustart nicht mehr). */
	function forget (): void {
		clearSession()
		ownId.value = null
		token.value = null
		ownName.value = null
		ownTimestamp.value = null
		players.value = []
		loaded.value = false
	}

	return {
		ownId,
		ownName,
		ownPosition,
		ownRegion,
		token,
		players,
		loaded,
		paused,
		online,
		now,
		entries,
		counts,
		staleIds,
		entryById,
		join,
		setOwnPosition,
		setOwnRegion,
		recordOwnUpload,
		receivePlayers,
		forget,
	}
})
