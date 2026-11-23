import type { PositionInput, Region } from '../../shared/types.js'

const MAX_NAME_LENGTH = 30
const MAX_REGION_NAME_LENGTH = 100
const REGION_KEYS = ['state', 'district', 'districtType', 'municipality'] as const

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

function isRegionName(value: unknown): boolean {
	return value === null || (typeof value === 'string' && value.length > 0 && value.length <= MAX_REGION_NAME_LENGTH)
}

/** Gebiet vom Client: alle vier Felder vorhanden, jeweils `null` oder ein nicht zu langer Name. */
function isRegion(value: unknown): value is Region {
	return isRecord(value) && REGION_KEYS.every((key) => isRegionName(value[key]))
}

function isOptionalRegion(value: unknown): boolean {
	return value === undefined || value === null || isRegion(value)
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
		isOptionalNumber(body.accuracy) &&
		isOptionalRegion(body.region)
	)
}
