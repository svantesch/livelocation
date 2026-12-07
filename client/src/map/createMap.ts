import type { Options as ZoomOptions } from 'ol/control/Zoom'

import { defaults as defaultControls } from 'ol/control/defaults'
import Zoom from 'ol/control/Zoom'
import TileLayer from 'ol/layer/Tile'
import Map from 'ol/Map'
import { fromLonLat } from 'ol/proj'
import TileWMS from 'ol/source/TileWMS'
import View from 'ol/View'

import type { PlayerLayer } from './playerLayer'
import type { RegionOutline } from './regionOutline'

import { createPlayerLayer } from './playerLayer'
import { createRegionOutline } from './regionOutline'

const basemap = new TileLayer({
	source: new TileWMS({
		url: 'https://sgx.geodatenzentrum.de/wms_topplus_open',
		params: { LAYERS: 'web_grau', FORMAT: 'image/png', TRANSPARENT: false },
		crossOrigin: 'anonymous',
	}),
})

/** Plus- bzw. Minus-Symbol; rein dekorativ, den Namen trägt der Button. OpenLayers erwartet ein HTML-Element. */
function icon (withVerticalBar: boolean): HTMLElement {
	const wrapper = document.createElement('span')
	wrapper.setAttribute('aria-hidden', 'true')
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
	svg.setAttribute('viewBox', '0 0 24 24')
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
	path.setAttribute('d', withVerticalBar ? 'M5 12h14M12 5v14' : 'M5 12h14')
	svg.append(path)
	wrapper.append(svg)
	return wrapper
}

/**
 * OpenLayers setzt an den Buttons nur `title`; DESIGN.md verlangt für Icon-Buttons ein aria-label.
 * Das title wird danach entfernt, sonst liest der Screenreader es als Beschreibung ein zweites Mal vor
 * („Zoom in, Schalter, Zoom in“).
 */
class MapZoom extends Zoom {
	constructor (options: ZoomOptions) {
		super(options)
		for (const button of this.element?.querySelectorAll('button') ?? []) {
			button.setAttribute('aria-label', button.title)
			button.removeAttribute('title')
		}
	}
}

/** Zoom-Buttons oben rechts im Stil der Icon-Buttons (Aussehen in main.css, Klasse `map-zoom`). */
function createZoomControl (): Zoom {
	return new MapZoom({
		className: 'map-zoom',
		zoomInLabel: icon(true),
		zoomOutLabel: icon(false),
		zoomInTipLabel: 'Zoom in',
		zoomOutTipLabel: 'Zoom out',
	})
}

/** Erzeugt die Karte ohne Ziel-Element, das Ziel setzt useOlMap mit `map.setTarget(...)`. */
export function createMap (): { map: Map; regions: RegionOutline; players: PlayerLayer } {
	const regions = createRegionOutline()
	const players = createPlayerLayer()
	const map = new Map({
		controls: defaultControls({ zoom: false }).extend([createZoomControl()]),
		// Spieler-Marker als oberste Ebene, darunter der Umriss des Gebiets
		layers: [basemap, regions.layer, players.layer],
		view: new View({ center: fromLonLat([13.405, 52.52]), zoom: 13 }),
	})
	return { map, regions, players }
}
