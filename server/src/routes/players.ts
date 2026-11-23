import { Router } from 'express'
import type { NextFunction, Response } from 'express'
import {
	addPlayer,
	getPlayer,
	isSharing,
	listPlayers,
	playerIdForToken,
	removePlayer,
	updatePosition,
} from '../playerStore.js'
import { isPositionInput, readName } from '../validation.js'

export const playersRouter = Router()

/** Nur der schmale Teil des Requests, damit `request.params` der jeweiligen Route typisiert bleibt. */
interface TokenRequest {
	header(name: string): string | undefined
}

/** Eigene Spieler-id aus dem geheimen Token, bei unbekanntem Token direkt 401. */
function authenticate(request: TokenRequest, response: Response): string | undefined {
	const id = playerIdForToken(request.header('X-Player-Token'))
	if (id === undefined) {
		response.status(401).json({ error: 'Unbekanntes oder fehlendes Token, bitte neu beitreten' })
	}
	return id
}

// Positionen anderer sieht nur, wer selbst gerade seine Position teilt.
function requireSharing(request: TokenRequest, response: Response, next: NextFunction): void {
	const id = authenticate(request, response)
	if (id === undefined) {
		return
	}
	if (!isSharing(id)) {
		response.status(403).json({ error: 'Position teilen, um andere Spieler zu sehen' })
		return
	}
	next()
}

playersRouter.get('/', requireSharing, (_request, response) => {
	response.json(listPlayers())
})

playersRouter.post('/', (request, response) => {
	const name = readName(request.body)
	if (!name) {
		response.status(400).json({ error: 'name muss 1 bis 30 Zeichen lang sein' })
		return
	}
	response.status(201).json(addPlayer(name))
})

// Eigene Position und Verlassen gehen über /me, der Spieler ergibt sich aus dem Token.
// Diese Routen stehen vor /:id, damit "me" nicht als id gelesen wird.
playersRouter.put('/me/position', (request, response) => {
	const id = authenticate(request, response)
	if (id === undefined) {
		return
	}
	if (!isPositionInput(request.body)) {
		response.status(400).json({ error: 'Ungültige Position: lat/lng außerhalb des Bereichs oder Zusatzwerte bzw. region fehlerhaft' })
		return
	}
	response.json(updatePosition(id, request.body))
})

playersRouter.delete('/me', (request, response) => {
	const id = authenticate(request, response)
	if (id === undefined) {
		return
	}
	removePlayer(id)
	response.status(204).end()
})

playersRouter.get('/:id', requireSharing, (request, response) => {
	const player = getPlayer(request.params.id)
	if (!player) {
		response.status(404).json({ error: 'Spieler nicht gefunden' })
		return
	}
	response.json(player)
})
