/**
 * Verwaltungsgebiete am Standort, ermittelt vom Client per WFS (VG250 des BKG).
 * Einzelne Felder sind `null`, wenn dort keins liegt (z. B. auf dem Wasser).
 */
export interface Region {
	/** Bundesland, z. B. „Schleswig-Holstein“ */
	state: string | null
	/** Kreis oder kreisfreie Stadt, z. B. „Plön“ */
	district: string | null
	/** Art des Kreises, z. B. „Kreis“ oder „Kreisfreie Stadt“ */
	districtType: string | null
	/** Gemeinde, z. B. „Plön“ */
	municipality: string | null
}

export interface Position {
	lat: number
	lng: number
	/** Geschwindigkeit in Metern pro Sekunde */
	speed: number | null
	/** Bewegungsrichtung in Grad (0 bis 360, 0 = Norden) */
	heading: number | null
	/** Genauigkeit der Position in Metern */
	accuracy: number | null
	/** `null`, solange der Client noch kein Gebiet ermittelt hat (oder keins sendet) */
	region: Region | null
	/** Zeitpunkt des Eintreffens auf dem Server als Unix-Zeit in Millisekunden */
	timestamp: number
}

/** Positionsdaten vom Client; fehlende Zusatzwerte werden `null`, den `timestamp` setzt der Server. */
export interface PositionInput {
	lat: number
	lng: number
	speed?: number | null
	heading?: number | null
	accuracy?: number | null
	region?: Region | null
}

export interface Player {
	id: string
	name: string
	/** `null`, solange der Spieler noch keine Position gesendet hat */
	position: Position | null
	/** Beitrittszeitpunkt als Unix-Zeit in Millisekunden */
	joinedAt: number
}

/** Antwort auf den Beitritt: der eigene Spieler und ein geheimes Token. */
export interface JoinResponse {
	player: Player
	/** Nur für den eigenen Client, wird nie an andere verteilt. Header `X-Player-Token`. */
	token: string
}
