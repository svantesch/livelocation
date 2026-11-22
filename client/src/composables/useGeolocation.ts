import { onScopeDispose, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { PositionInput } from '@shared/types'
import { useLocationPermissionStore } from '@/stores/locationPermissionStore'

const OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }

function orNull(value: number | null): number | null {
	return value === null || Number.isNaN(value) ? null : value
}

/**
 * Verfolgt die eigene Position mit watchPosition.
 * Jeder Aufruf startet einen eigenen GPS-Watch, deshalb nur an einer Stelle (MapView) aufrufen
 * und `position` von dort weiterreichen.
 */
export function useGeolocation(): { position: Ref<PositionInput | null>; unavailable: Ref<boolean> } {
	const permission = useLocationPermissionStore()
	const position = ref<PositionInput | null>(null)
	const unavailable = ref(false)
	let watchId: number | null = null

	function onSuccess({ coords }: GeolocationPosition): void {
		position.value = {
			lat: coords.latitude,
			lng: coords.longitude,
			speed: orNull(coords.speed),
			heading: orNull(coords.heading),
			accuracy: coords.accuracy,
		}
		unavailable.value = false
		permission.setStatus('granted')
	}

	function onError(error: GeolocationPositionError): void {
		if (error.code === error.PERMISSION_DENIED) {
			stop()
			position.value = null
			permission.setStatus('denied')
			return
		}
		// Nicht ermittelbar oder Timeout: nur werten, solange es noch keine Position gibt,
		// sonst bleibt die letzte Position (Firefox meldet bei Stillstand oft Timeouts).
		if (position.value === null) {
			unavailable.value = true
		}
	}

	function start(): void {
		// watchPosition gibt die id synchron zurück, bevor ein Callback läuft. Das verhindert einen Doppelstart.
		if (watchId !== null) {
			return
		}
		watchId = navigator.geolocation.watchPosition(onSuccess, onError, OPTIONS)
	}

	function stop(): void {
		if (watchId !== null) {
			navigator.geolocation.clearWatch(watchId)
			watchId = null
		}
	}

	// Freigabe in den Browser-Einstellungen geändert: Watch neu starten oder beenden.
	watch(
		() => permission.status,
		(status) => {
			if (status === 'granted') {
				start()
			} else if (status === 'denied') {
				stop()
				position.value = null
			}
		},
	)

	start()
	onScopeDispose(stop)

	return { position, unavailable }
}
