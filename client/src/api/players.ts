import type { JoinResponse, Player, PositionInput } from '@shared/types'

const BASE_URL = '/api/players'

/** Fehler der API, `status` ist der HTTP-Statuscode (z. B. 403, wenn die eigene Position nicht geteilt wird). */
export class ApiError extends Error {
	readonly status: number

	constructor (status: number, message: string) {
		super(message)
		this.name = 'ApiError'
		this.status = status
	}
}

async function request (url: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(url, init)
	if (!response.ok) {
		// Der Server antwortet bei Fehlern mit { error: string }
		const body = (await response.json().catch(() => null)) as { error?: string } | null
		throw new ApiError(response.status, body?.error ?? `Error ${String(response.status)}`)
	}
	return response
}

/**
 * Header als Name-Wert-Paare: Namen wie `Content-Type` lassen sich nicht als camelCase-Objektschlüssel schreiben.
 */
type HeaderList = [name: string, value: string][]

const JSON_HEADER: HeaderList = [['Content-Type', 'application/json']]

/** Das geheime Token aus dem Beitritt beweist, wer fragt. Die Spieler-id allein reicht nicht. */
function authHeaders (token: string): HeaderList {
	return [['X-Player-Token', token]]
}

export async function joinGame (name: string): Promise<JoinResponse> {
	const response = await request(BASE_URL, {
		method: 'POST',
		headers: JSON_HEADER,
		body: JSON.stringify({ name }),
	})
	return (await response.json()) as JoinResponse
}

export async function sendPosition (token: string, position: PositionInput): Promise<Player> {
	const response = await request(`${BASE_URL}/me/position`, {
		method: 'PUT',
		headers: [...JSON_HEADER, ...authHeaders(token)],
		body: JSON.stringify(position),
	})
	return (await response.json()) as Player
}

export async function fetchPlayers (token: string): Promise<Player[]> {
	const response = await request(BASE_URL, { headers: authHeaders(token) })
	return (await response.json()) as Player[]
}

export async function fetchPlayer (token: string, id: string): Promise<Player> {
	const response = await request(`${BASE_URL}/${id}`, { headers: authHeaders(token) })
	return (await response.json()) as Player
}

export async function leaveGame (token: string): Promise<void> {
	await request(`${BASE_URL}/me`, { method: 'DELETE', headers: authHeaders(token) })
}
