import type { JoinResponse, Player, PositionInput } from '@shared/types'

const BASE_URL = '/api/players'

/** Fehler der API, `status` ist der HTTP-Statuscode (z. B. 403, wenn die eigene Position nicht geteilt wird). */
export class ApiError extends Error {
	readonly status: number

	constructor(status: number, message: string) {
		super(message)
		this.name = 'ApiError'
		this.status = status
	}
}

async function request(url: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(url, init)
	if (!response.ok) {
		// Der Server antwortet bei Fehlern mit { error: string }
		const body: { error?: string } | null = await response.json().catch(() => null)
		throw new ApiError(response.status, body?.error ?? `Fehler ${response.status}`)
	}
	return response
}

/** Das geheime Token aus dem Beitritt beweist, wer fragt. Die Spieler-id allein reicht nicht. */
function authHeaders(token: string): Record<string, string> {
	return { 'X-Player-Token': token }
}

export async function joinGame(name: string): Promise<JoinResponse> {
	const response = await request(BASE_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ name }),
	})
	return response.json()
}

export async function sendPosition(token: string, position: PositionInput): Promise<Player> {
	const response = await request(`${BASE_URL}/me/position`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
		body: JSON.stringify(position),
	})
	return response.json()
}

export async function fetchPlayers(token: string): Promise<Player[]> {
	const response = await request(BASE_URL, { headers: authHeaders(token) })
	return response.json()
}

export async function fetchPlayer(token: string, id: string): Promise<Player> {
	const response = await request(`${BASE_URL}/${id}`, { headers: authHeaders(token) })
	return response.json()
}

export async function leaveGame(token: string): Promise<void> {
	await request(`${BASE_URL}/me`, { method: 'DELETE', headers: authHeaders(token) })
}
