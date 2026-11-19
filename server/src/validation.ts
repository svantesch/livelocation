import type { PositionInput } from '../../shared/types.js'

const MAX_NAME_LENGTH = 30

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

function isOptionalNumber(value: unknown): boolean {
	return value === undefined || value === null || typeof value === 'number'
}

/** Gibt den getrimmten Namen zurück oder `null`, wenn er fehlt oder ungültig ist. */
export function readName(body: unknown): string | null {
	if (!isRecord(body) || typeof body.name !== 'string') {
		return null
	}
	const name = body.name.trim()
	return name.length > 0 && name.length <= MAX_NAME_LENGTH ? name : null
}

export function isPositionInput(body: unknown): body is PositionInput {
	return (
		isRecord(body) &&
		typeof body.lat === 'number' &&
		body.lat >= -90 &&
		body.lat <= 90 &&
		typeof body.lng === 'number' &&
		body.lng >= -180 &&
		body.lng <= 180 &&
		isOptionalNumber(body.speed) &&
		isOptionalNumber(body.heading) &&
		isOptionalNumber(body.accuracy)
	)
}
