import type { Player, PositionInput } from '@shared/types'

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

function jsonBody(method: string, body: unknown): RequestInit {
	return {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	}
}

/** Header, mit dem der Server erkennt, wer fragt (nur wer seine Position teilt, sieht andere). */
function asPlayer(ownId: string): RequestInit {
	return { headers: { 'X-Player-Id': ownId } }
}

export async function joinGame(name: string): Promise<Player> {
	const response = await request(BASE_URL, jsonBody('POST', { name }))
	return response.json()
}

export async function sendPosition(id: string, position: PositionInput): Promise<Player> {
	const response = await request(`${BASE_URL}/${id}/position`, jsonBody('PUT', position))
	return response.json()
}

export async function fetchPlayers(ownId: string): Promise<Player[]> {
	const response = await request(BASE_URL, asPlayer(ownId))
	return response.json()
}

export async function fetchPlayer(ownId: string, id: string): Promise<Player> {
	const response = await request(`${BASE_URL}/${id}`, asPlayer(ownId))
	return response.json()
}

export async function leaveGame(id: string): Promise<void> {
	await request(`${BASE_URL}/${id}`, { method: 'DELETE' })
}
