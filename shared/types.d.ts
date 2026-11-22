export interface Position {
	lat: number
	lng: number
	/** Geschwindigkeit in Metern pro Sekunde */
	speed: number | null
	/** Bewegungsrichtung in Grad (0 bis 360, 0 = Norden) */
	heading: number | null
	/** Genauigkeit der Position in Metern */
	accuracy: number | null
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
