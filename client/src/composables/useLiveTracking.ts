import type { PositionInput } from '@shared/types'
import type { Ref } from 'vue'

import { onScopeDispose, watch } from 'vue'

import { ApiError, fetchPlayers, sendPosition } from '@/api/players'
import { usePlayerStore } from '@/stores/playerStore'
import { runInBackground } from '@/utils/runInBackground'

/** Höchstens 4 Positionen pro Sekunde senden. */
const SEND_INTERVAL_MS = 250
/** Bei Stillstand die letzte Position spätestens so oft erneut senden (Server-Grenze: 30 s). */
const RESEND_AFTER_MS = 10_000
const POLL_INTERVAL_MS = 1000
const POLL_MAX_DELAY_MS = 15_000

/** Server nicht erreichbar: Netzfehler oder 5xx (auch vom Vite-Proxy, wenn der Server aus ist). */
function isOffline (error: unknown): boolean {
	return !(error instanceof ApiError) || error.status >= 500
}

/** 401: Token unbekannt, z. B. weil der Server neu gestartet wurde oder der Spieler abgelaufen ist. */
function isUnknownToken (error: unknown): boolean {
	return error instanceof ApiError && error.status === 401
}

/**
 * Sendet die eigene Position an den Server und fragt jede Sekunde die anderen Spieler ab.
 * Nur einmal aufrufen (in MapView), zusammen mit useGeolocation.
 */
export function useLiveTracking (position: Ref<PositionInput | null>): void {
	const store = usePlayerStore()
	let active = document.visibilityState === 'visible'

	// ---- Senden ----
	let pending: PositionInput | null = null
	let sending = false
	let lastAttemptAt = 0
	let throttleTimer: ReturnType<typeof setTimeout> | undefined
	let resendTimer: ReturnType<typeof setInterval> | undefined

	function queue (next: PositionInput): void {
		pending = next
		schedule()
	}

	function schedule (): void {
		if (!active || sending || throttleTimer !== undefined || pending === null) {
			return
		}
		const wait = lastAttemptAt + SEND_INTERVAL_MS - Date.now()
		if (wait > 0) {
			throttleTimer = setTimeout(() => {
				throttleTimer = undefined
				runInBackground(flush())
			}, wait)
			return
		}
		runInBackground(flush())
	}

	async function flush (): Promise<void> {
		const token = store.token
		if (!active || sending || pending === null || token === null) {
			return
		}
		const next = pending
		pending = null
		sending = true
		lastAttemptAt = Date.now()
		try {
			// Das zuletzt ermittelte Gebiet (useOwnRegion) geht mit jeder Meldung mit.
			store.recordOwnUpload(await sendPosition(token, { ...next, region: store.ownRegion }))
			store.online = true
			// Erst nach dem ersten erfolgreichen Senden abfragen, sonst käme sofort 403.
			startPolling()
		} catch (error) {
			if (isUnknownToken(error)) {
				// Server kennt das Token nicht mehr (Neustart): neu beitreten, App.vue leitet zur Freigabe.
				store.forget()
			} else if (isOffline(error)) {
				store.online = false
			}
		} finally {
			sending = false
			schedule()
		}
	}

	function startResendTimer (): void {
		resendTimer = setInterval(() => {
			if (position.value && Date.now() - lastAttemptAt >= RESEND_AFTER_MS) {
				queue(position.value)
			}
		}, 1000)
	}

	// ---- Abfragen ----
	let pollTimer: ReturnType<typeof setTimeout> | undefined
	let polling = false
	/** Jede gestartete Abfrage-Kette hat eine Nummer; alte Ketten beenden sich selbst. */
	let pollGeneration = 0
	let pollDelay = POLL_INTERVAL_MS

	function startPolling (): void {
		if (polling || !active) {
			return
		}
		polling = true
		pollDelay = POLL_INTERVAL_MS
		runInBackground(poll(++pollGeneration))
	}

	function stopPolling (): void {
		polling = false
		pollGeneration++
		clearTimeout(pollTimer)
	}

	async function poll (generation: number): Promise<void> {
		const token = store.token
		if (generation !== pollGeneration || token === null) {
			return
		}
		try {
			const players = await fetchPlayers(token)
			if (generation !== pollGeneration) {
				return
			}
			store.receivePlayers(players)
			store.paused = false
			store.online = true
			pollDelay = POLL_INTERVAL_MS
		} catch (error) {
			if (generation !== pollGeneration) {
				return
			}
			if (isUnknownToken(error)) {
				store.forget()
				return
			}
			if (isOffline(error)) {
				// Reconnect: Abstand verdoppeln bis 15 s
				store.online = false
				pollDelay = Math.min(pollDelay * 2, POLL_MAX_DELAY_MS)
			} else {
				// 403: eigene Position älter als 30 s, der Server schickt keine Daten mehr.
				store.paused = true
				store.players = []
				pollDelay = POLL_INTERVAL_MS
			}
		}
		pollTimer = setTimeout(() => { runInBackground(poll(generation)) }, pollDelay)
	}

	// ---- Pause im Hintergrund ----
	function pause (): void {
		active = false
		clearTimeout(throttleTimer)
		throttleTimer = undefined
		clearInterval(resendTimer)
		stopPolling()
	}

	function resume (): void {
		active = true
		startResendTimer()
		// Sofort senden; die Abfrage startet danach von selbst wieder.
		if (position.value) {
			queue(position.value)
		}
	}

	function onVisibilityChange (): void {
		if (document.visibilityState === 'hidden') {
			pause()
		} else if (!active) {
			resume()
		}
	}

	document.addEventListener('visibilitychange', onVisibilityChange)

	watch(position, (next) => {
		if (next) {
			queue(next)
		}
	})

	watch(
		() => store.token,
		(token) => {
			if (token === null) {
				stopPolling()
			} else if (position.value) {
				queue(position.value)
			}
		},
	)

	// Die Meldung zur neuen Position geht raus, bevor die WFS-Abfrage das neue Gebiet liefert.
	// Ändert es sich danach, sofort erneut senden statt bis zum nächsten Resend (10 s) zu warten.
	watch(
		() => store.ownRegion,
		() => {
			if (position.value) {
				queue(position.value)
			}
		},
	)

	if (active) {
		resume()
	}

	onScopeDispose(() => {
		pause()
		document.removeEventListener('visibilitychange', onVisibilityChange)
	})
}
