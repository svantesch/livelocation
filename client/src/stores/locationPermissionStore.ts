import { ref } from 'vue'
import { defineStore } from 'pinia'

/** 'unknown', solange der Browser noch nicht geantwortet hat (oder keine Permissions-API hat). */
export type LocationPermission = PermissionState | 'unknown'

/** Ob der Nutzer die Standortfreigabe im Browser erteilt hat, live aktualisiert. */
export const useLocationPermissionStore = defineStore('locationPermission', () => {
	const status = ref<LocationPermission>('unknown')
	/** Standort ist erlaubt, lässt sich aber nicht ermitteln (kein GPS, Timeout). */
	const unavailable = ref(false)

	function setStatus(value: LocationPermission): void {
		status.value = value
	}

	function setUnavailable(value: boolean): void {
		unavailable.value = value
	}

	// Ändert der Nutzer die Freigabe in den Browser-Einstellungen, meldet onchange den neuen Wert.
	// `ready` wird immer erfüllt, damit der Router-Guard darauf warten kann.
	const ready: Promise<void> = navigator.permissions
		? navigator.permissions
				.query({ name: 'geolocation' })
				.then((result) => {
					status.value = result.state
					result.onchange = () => {
						status.value = result.state
					}
				})
				.catch(() => {
					// Ohne Antwort bleibt 'unknown', bis eine Standortabfrage den Status setzt.
				})
		: Promise.resolve()

	/**
	 * Fragt den Standort einmal ab: löst die Browser-Abfrage aus bzw. prüft nach dem Blockieren neu.
	 * Direkt im Klick-Handler aufrufen, Safari verlangt dafür eine Nutzergeste.
	 */
	function request(): Promise<void> {
		return new Promise((resolve) => {
			navigator.geolocation.getCurrentPosition(
				() => {
					status.value = 'granted'
					unavailable.value = false
					resolve()
				},
				(error) => {
					if (error.code === error.PERMISSION_DENIED) {
						status.value = 'denied'
					} else {
						unavailable.value = true
					}
					resolve()
				},
				{ enableHighAccuracy: true, timeout: 15000 },
			)
		})
	}

	return { status, unavailable, ready, setStatus, setUnavailable, request }
})
