import { Router } from 'express'
import type { NextFunction, Response } from 'express'
import {
	addPlayer,
	getPlayer,
	isSharing,
	listPlayers,
	removePlayer,
	updatePosition,
} from '../playerStore.js'
import { isPositionInput, readName } from '../validation.js'

export const playersRouter = Router()

// Positionen anderer sieht nur, wer selbst gerade seine Position teilt.
// Der Request-Typ ist bewusst schmal, damit `request.params` der jeweiligen Route typisiert bleibt.
function requireSharing(
	request: { header(name: string): string | undefined },
	response: Response,
	next: NextFunction,
): void {
	if (!isSharing(request.header('X-Player-Id'))) {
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

playersRouter.get('/:id', requireSharing, (request, response) => {
	const player = getPlayer(request.params.id)
	if (!player) {
		response.status(404).json({ error: 'Spieler nicht gefunden' })
		return
	}
	response.json(player)
})

playersRouter.put('/:id/position', (request, response) => {
	if (!getPlayer(request.params.id)) {
		response.status(404).json({ error: 'Spieler nicht gefunden' })
		return
	}
	if (!isPositionInput(request.body)) {
		response.status(400).json({ error: 'lat und lng müssen gültige Koordinaten sein' })
		return
	}
	response.json(updatePosition(request.params.id, request.body))
})

playersRouter.delete('/:id', (request, response) => {
	if (!removePlayer(request.params.id)) {
		response.status(404).json({ error: 'Spieler nicht gefunden' })
		return
	}
	response.status(204).end()
})
