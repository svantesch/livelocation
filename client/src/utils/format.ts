/** Anzeige-Formate auf Englisch. Fehlende Werte werden zu „–“. */

const MISSING = '–'

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const degrees = new Intl.NumberFormat('en-US', { minimumFractionDigits: 5, maximumFractionDigits: 5 })

/** Name oder „–“ */
export function formatName (name: string | null | undefined): string {
	return name ?? MISSING
}

/** „3 s ago“, „4 min ago“, „2 h ago“ */
export function formatAge (ms: number | null): string {
	if (ms === null) {
		return MISSING
	}
	const seconds = Math.floor(ms / 1000)
	if (seconds < 60) {
		return `${integer.format(seconds)} s ago`
	}
	const minutes = Math.floor(seconds / 60)
	if (minutes < 60) {
		return `${integer.format(minutes)} min ago`
	}
	return `${integer.format(Math.floor(minutes / 60))} h ago`
}

/** Meter pro Sekunde als „4 km/h“ */
export function formatSpeed (metersPerSecond: number | null): string {
	return metersPerSecond === null ? MISSING : `${integer.format(metersPerSecond * 3.6)} km/h`
}

/** „±12 m“ */
export function formatAccuracy (meters: number | null): string {
	return meters === null ? MISSING : `±${integer.format(meters)} m`
}

/** Breite und Länge getrennt, z. B. „54.32133° N“ und „10.13489° E“. */
export function formatCoordinates (lat: number, lng: number): { lat: string; lng: string } {
	return {
		lat: `${degrees.format(Math.abs(lat))}° ${lat < 0 ? 'S' : 'N'}`,
		lng: `${degrees.format(Math.abs(lng))}° ${lng < 0 ? 'W' : 'E'}`,
	}
}
