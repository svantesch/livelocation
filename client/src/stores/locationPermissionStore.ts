import { ref } from 'vue'
import { defineStore } from 'pinia'

/** 'unknown', solange der Browser noch nicht geantwortet hat (oder keine Permissions-API hat). */
export type LocationPermission = PermissionState | 'unknown'

/** Ob der Nutzer die Standortfreigabe im Browser erteilt hat, live aktualisiert. */
export const useLocationPermissionStore = defineStore('locationPermission', () => {
	const status = ref<LocationPermission>('unknown')

	function setStatus(value: LocationPermission): void {
		status.value = value
	}

	// Ändert der Nutzer die Freigabe in den Browser-Einstellungen, meldet onchange den neuen Wert.
	navigator.permissions
		?.query({ name: 'geolocation' })
		.then((result) => {
			status.value = result.state
			result.onchange = () => {
				status.value = result.state
			}
		})
		.catch(() => {
			// Ohne Antwort bleibt 'unknown', bis useGeolocation den Status setzt.
		})

	return { status, setStatus }
})
