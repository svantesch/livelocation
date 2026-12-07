import type { PositionInput, Region } from '@shared/types'

import { onScopeDispose, watch } from 'vue'

import { fetchRegion } from '@/map/regionLookup'
import { usePlayerStore } from '@/stores/playerStore'
import { runInBackground } from '@/utils/runInBackground'

/** Erst ab dieser Entfernung zur letzten Abfrage neu fragen. */
const MIN_MOVE_METERS = 100
/** Ungenauere Positionen taugen nicht für eine Gemeinde. */
const MAX_ACCURACY_METERS = 1000
/** Nach einem Fehler frühestens so spät erneut versuchen. */
const RETRY_AFTER_MS = 30_000
const CACHE_SIZE = 200
const METERS_PER_DEGREE = 111_320

interface Point {
	lat: number
	lng: number
}

/** Abstand in Metern, für kurze Strecken genau genug. */
function distanceMeters (a: Point, b: Point): number {
	const north = (b.lat - a.lat) * METERS_PER_DEGREE
	const east = (b.lng - a.lng) * METERS_PER_DEGREE * Math.cos((a.lat * Math.PI) / 180)
	return Math.hypot(north, east)
}

/** Gerundet auf 3 Nachkommastellen, etwa 110 × 65 m in Norddeutschland. */
function cacheKey ({ lat, lng }: Point): string {
	return `${lat.toFixed(3)},${lng.toFixed(3)}`
}

/**
 * Ermittelt Bundesland, Kreis und Gemeinde der eigenen Position per WFS und legt sie im playerStore ab;
 * useLiveTracking schickt sie mit der Position mit. Nur einmal aufrufen (in MapView).
 * Abgefragt wird nur bei merklicher Bewegung, Ergebnisse werden pro gerundeter Position gemerkt.
 */
export function useOwnRegion (): void {
	const store = usePlayerStore()
	const cache = new Map<string, Region>()
	let lastLookup: Point | null = null
	/** Neueste Position, die noch geprüft werden muss (während eine Anfrage läuft). */
	let pending: PositionInput | null = null
	let busy = false
	let retryAt = 0
	let retryTimer: ReturnType<typeof setTimeout> | undefined
	let controller: AbortController | null = null

	/** Map hält die Einfügereihenfolge: neu einsortieren, ältesten Eintrag verwerfen. */
	function remember (key: string, region: Region): void {
		cache.delete(key)
		cache.set(key, region)
		if (cache.size > CACHE_SIZE) {
			const oldest = cache.keys().next().value
			if (oldest !== undefined) {
				cache.delete(oldest)
			}
		}
	}

	function apply (position: Point, key: string, region: Region): void {
		remember(key, region)
		lastLookup = { lat: position.lat, lng: position.lng }
		store.setOwnRegion(region)
	}

	function needsLookup (position: PositionInput): boolean {
		if ((position.accuracy ?? 0) > MAX_ACCURACY_METERS) {
			return false
		}
		return lastLookup === null || distanceMeters(lastLookup, position) >= MIN_MOVE_METERS
	}

	/** Nach einem Fehler einmal später mit der dann aktuellen Position erneut prüfen, auch ohne neue Meldung. */
	function scheduleRetry (): void {
		retryAt = Date.now() + RETRY_AFTER_MS
		clearTimeout(retryTimer)
		retryTimer = setTimeout(() => {
			retryTimer = undefined
			pending = store.ownPosition
			runInBackground(check())
		}, RETRY_AFTER_MS)
	}

	async function check (): Promise<void> {
		if (busy || pending === null) {
			return
		}
		const position = pending
		pending = null
		if (!needsLookup(position)) {
			return
		}
		const key = cacheKey(position)
		const cached = cache.get(key)
		if (cached) {
			apply(position, key, cached)
			return
		}
		if (Date.now() < retryAt) {
			return
		}

		busy = true
		const current = new AbortController()
		controller = current
		try {
			apply(position, key, await fetchRegion(position.lat, position.lng, current.signal))
		} catch {
			// Letztes bekanntes Gebiet bleibt stehen.
			if (!current.signal.aborted) {
				scheduleRetry()
			}
		} finally {
			busy = false
			controller = null
		}
		if (!current.signal.aborted) {
			// Inzwischen eingetroffene Position nachholen
			runInBackground(check())
		}
	}

	watch(
		() => store.ownPosition,
		(position) => {
			if (position) {
				pending = position
				runInBackground(check())
			}
		},
		{ immediate: true },
	)

	onScopeDispose(() => {
		controller?.abort()
		clearTimeout(retryTimer)
	})
}
