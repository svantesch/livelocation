import type { Coordinate } from 'ol/coordinate'
import type Feature from 'ol/Feature'

import { asArray } from 'ol/color'
import VectorLayer from 'ol/layer/Vector'
import { toLonLat } from 'ol/proj'
import VectorSource from 'ol/source/Vector'
import { Fill, Stroke, Style } from 'ol/style'

import { runInBackground } from '@/utils/runInBackground'

import type { RegionLevel } from './regionLookup'

import { fetchOutline, levelForZoom } from './regionLookup'
import { readMapColors } from './tokens'

export interface RegionOutline {
	layer: VectorLayer
	/** Umriss für den ausgewählten Spieler (Kartenkoordinate) bei dieser Zoomstufe; `null` blendet aus. */
	update(coordinate: Coordinate | null, zoom: number | undefined): void
	refreshColors(): void
}

function createStyle (): Style {
	const { hl } = readMapColors()
	const [red = 0, green = 0, blue = 0] = asArray(hl)
	return new Style({
		stroke: new Stroke({ color: hl, width: 2.5 }),
		fill: new Fill({ color: [red, green, blue, 0.08] }),
	})
}

/** Kachel von etwa 100 m: pro Kachel und Ebene wird höchstens einmal gefragt. */
function tileKey ([x = 0, y = 0]: Coordinate): string {
	return [Math.round(x / 100), Math.round(y / 100)].join(',')
}

/**
 * Zeigt genau einen Umriss: Bundesland, Kreis oder Gemeinde (je nach Zoom), in dem der ausgewählte Spieler steht.
 * Liegt er noch im zuletzt geladenen Umriss der Ebene, gibt es keine neue Anfrage.
 */
export function createRegionOutline (): RegionOutline {
	const source = new VectorSource()
	const layer = new VectorLayer({ source, style: createStyle() })
	const loaded: Partial<Record<RegionLevel, Feature>> = {}
	const askedAt: Partial<Record<RegionLevel, string>> = {}
	/** Nur die Antwort zum neuesten Aufruf wird angezeigt. */
	let latest = 0

	async function update (coordinate: Coordinate | null, zoom: number | undefined): Promise<void> {
		const call = ++latest
		source.clear()
		if (coordinate === null || zoom === undefined) {
			return
		}
		const level = levelForZoom(zoom)
		const known = loaded[level]
		if (known?.getGeometry()?.intersectsCoordinate(coordinate)) {
			source.addFeature(known)
			return
		}
		// Schon gefragt (läuft noch, nichts gefunden oder Fehler): erst in der nächsten Kachel wieder
		const key = tileKey(coordinate)
		if (askedAt[level] === key) {
			return
		}
		askedAt[level] = key
		const [lng = 0, lat = 0] = toLonLat(coordinate)
		const feature = await fetchOutline(level, lat, lng).catch(() => null)
		if (feature) {
			loaded[level] = feature
			if (call === latest) {
				source.addFeature(feature)
			}
		}
	}

	return {
		layer,
		update: (coordinate, zoom) => { runInBackground(update(coordinate, zoom)) },
		refreshColors: () => { layer.setStyle(createStyle()) },
	}
}
