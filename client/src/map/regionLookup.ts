import type { Region } from '@shared/types'
import { VG250_URL } from './vg250'

/** Geofaktor 4 = Landfläche; daneben gibt es Teilflächen für Gewässer. */
const LAND_GEOFACTOR = 4

interface Area {
	name: string
	type: string | null
	geofactor: number | null
}

/**
 * Exakter Punkt-Filter (FES 2.0). Eine BBOX-Abfrage reicht nicht: Der Dienst liefert dann auch
 * Nachbarkreise, deren Umriss-Rechteck den Punkt enthält.
 */
function intersectsFilter(lat: number, lng: number): string {
	return (
		'<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2">' +
		'<fes:Intersects><fes:ValueReference>geom</fes:ValueReference>' +
		// EPSG:4326 als URN: Achsenreihenfolge Breite, Länge
		`<gml:Point srsName="urn:ogc:def:crs:EPSG::4326"><gml:pos>${lat.toFixed(6)} ${lng.toFixed(6)}</gml:pos></gml:Point>` +
		'</fes:Intersects></fes:Filter>'
	)
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

/** GeoJSON-Antwort typsicher lesen; Features ohne Namen werden übersprungen. */
function readAreas(body: unknown): Area[] {
	if (!isRecord(body) || !Array.isArray(body.features)) {
		throw new Error('Unerwartete Antwort des WFS')
	}
	const features: unknown[] = body.features
	return features.flatMap((feature): Area[] => {
		if (!isRecord(feature) || !isRecord(feature.properties)) {
			return []
		}
		const { gen, bez, gf } = feature.properties
		if (typeof gen !== 'string' || gen === '') {
			return []
		}
		return [{ name: gen, type: typeof bez === 'string' ? bez : null, geofactor: typeof gf === 'number' ? gf : null }]
	})
}

/** Gebiet einer VG250-Ebene am Punkt, `null` wenn dort keins liegt (z. B. auf dem Meer). */
async function queryArea(typeName: string, lat: number, lng: number, signal?: AbortSignal): Promise<Area | null> {
	const params = new URLSearchParams({
		service: 'WFS',
		version: '2.0.0',
		request: 'GetFeature',
		typeNames: typeName,
		outputFormat: 'application/json',
		// ohne Geometrie, nur die Namen
		propertyName: 'gen,bez,gf',
		count: '5',
		filter: intersectsFilter(lat, lng),
	})
	const response = await fetch(`${VG250_URL}?${params.toString()}`, { signal })
	if (!response.ok) {
		throw new Error(`WFS ${typeName}: HTTP ${response.status}`)
	}
	const areas = readAreas(await response.json())
	return areas.find((area) => area.geofactor === LAND_GEOFACTOR) ?? areas[0] ?? null
}

/** Bundesland, Kreis und Gemeinde am Punkt; drei kleine Anfragen parallel (der Dienst kann keine Ebenen kombinieren). */
export async function fetchRegion(lat: number, lng: number, signal?: AbortSignal): Promise<Region> {
	const [state, district, municipality] = await Promise.all([
		queryArea('vg250_lan', lat, lng, signal),
		queryArea('vg250_krs', lat, lng, signal),
		queryArea('vg250_gem', lat, lng, signal),
	])
	return {
		state: state?.name ?? null,
		district: district?.name ?? null,
		districtType: district?.type ?? null,
		municipality: municipality?.name ?? null,
	}
}
