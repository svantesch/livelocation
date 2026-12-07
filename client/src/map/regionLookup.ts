import type { Region } from '@shared/types'
import type Feature from 'ol/Feature'

import GeoJSON from 'ol/format/GeoJSON'

import { VG250_URL } from './vg250'

/** Geofaktor 4 = Landfläche; daneben gibt es Teilflächen für Gewässer. */
const LAND_GEOFACTOR = 4

/** Verwaltungsebene; welche gezeigt wird, hängt vom Zoom ab. */
export type RegionLevel = 'state' | 'district' | 'municipality'

const TYPE_NAMES: Record<RegionLevel, string> = {
	state: 'vg250_lan',
	district: 'vg250_krs',
	municipality: 'vg250_gem',
}

/** Herausgezoomt Bundesland, mittel Kreis, nah Gemeinde. */
export function levelForZoom (zoom: number): RegionLevel {
	if (zoom < 9) {
		return 'state'
	}
	return zoom < 11 ? 'district' : 'municipality'
}

interface Area {
	name: string
	type: string | null
	geofactor: number | null
}

/**
 * Exakter Punkt-Filter (FES 2.0). Eine BBOX-Abfrage reicht nicht: Der Dienst liefert dann auch
 * Nachbarkreise, deren Umriss-Rechteck den Punkt enthält.
 */
function intersectsFilter (lat: number, lng: number): string {
	return (
		'<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2">' +
		'<fes:Intersects><fes:ValueReference>geom</fes:ValueReference>' +
		// EPSG:4326 als URN: Achsenreihenfolge Breite, Länge
		`<gml:Point srsName="urn:ogc:def:crs:EPSG::4326"><gml:pos>${lat.toFixed(6)} ${lng.toFixed(6)}</gml:pos></gml:Point>` +
		'</fes:Intersects></fes:Filter>'
	)
}

/** GetFeature-Anfrage für den Punkt; `extra` ergänzt bzw. überschreibt Parameter. */
async function getFeatures (
	typeName: string,
	lat: number,
	lng: number,
	extra: Record<string, string>,
	signal?: AbortSignal,
): Promise<unknown> {
	const params = new URLSearchParams({
		service: 'WFS',
		version: '2.0.0',
		request: 'GetFeature',
		typeNames: typeName,
		outputFormat: 'application/json',
		count: '5',
		filter: intersectsFilter(lat, lng),
		...extra,
	})
	const response = await fetch(`${VG250_URL}?${params.toString()}`, { signal })
	if (!response.ok) {
		throw new Error(`WFS ${typeName}: HTTP ${String(response.status)}`)
	}
	return response.json()
}

function isRecord (value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

/** GeoJSON-Antwort typsicher lesen; Features ohne Namen werden übersprungen. */
function readAreas (body: unknown): Area[] {
	if (!isRecord(body) || !Array.isArray(body.features)) {
		throw new Error('Unexpected WFS response')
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
async function queryArea (level: RegionLevel, lat: number, lng: number, signal?: AbortSignal): Promise<Area | null> {
	// ohne Geometrie, nur die Namen
	const body = await getFeatures(TYPE_NAMES[level], lat, lng, { propertyName: 'gen,bez,gf' }, signal)
	const areas = readAreas(body)
	return areas.find((area) => area.geofactor === LAND_GEOFACTOR) ?? areas[0] ?? null
}

/** Bundesland, Kreis und Gemeinde am Punkt; drei kleine Anfragen parallel (der Dienst kann keine Ebenen kombinieren). */
export async function fetchRegion (lat: number, lng: number, signal?: AbortSignal): Promise<Region> {
	const [state, district, municipality] = await Promise.all([
		queryArea('state', lat, lng, signal),
		queryArea('district', lat, lng, signal),
		queryArea('municipality', lat, lng, signal),
	])
	return {
		state: state?.name ?? null,
		district: district?.name ?? null,
		districtType: district?.type ?? null,
		municipality: municipality?.name ?? null,
	}
}

const geoJson = new GeoJSON({ dataProjection: 'EPSG:3857', featureProjection: 'EPSG:3857' })

/**
 * Umriss (Landfläche) der Ebene am Punkt, direkt in Kartenkoordinaten.
 * `null` auf dem Wasser: dort gibt es nur Gewässer-Teilflächen, die als Umriss nichts aussagen.
 */
export async function fetchOutline (
	level: RegionLevel,
	lat: number,
	lng: number,
	signal?: AbortSignal,
): Promise<Feature | null> {
	const body = await getFeatures(
		TYPE_NAMES[level],
		lat,
		lng,
		{ propertyName: 'gen,gf,geom', srsName: 'EPSG:3857' },
		signal,
	)
	readAreas(body) // prüft die Grundform der Antwort
	const features = geoJson.readFeatures(body)
	return features.find((feature) => feature.get('gf') === LAND_GEOFACTOR) ?? null
}
