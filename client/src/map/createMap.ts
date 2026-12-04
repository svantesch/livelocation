import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import TileWMS from 'ol/source/TileWMS'
import { fromLonLat } from 'ol/proj'
import { createPlayerLayer } from './playerLayer'
import type { PlayerLayer } from './playerLayer'
import { createRegionOutline } from './regionOutline'
import type { RegionOutline } from './regionOutline'

const basemap = new TileLayer({
	source: new TileWMS({
		url: 'https://sgx.geodatenzentrum.de/wms_topplus_open',
		params: { LAYERS: 'web_grau', FORMAT: 'image/png', TRANSPARENT: false },
		crossOrigin: 'anonymous',
	}),
})

/** Erzeugt die Karte ohne Ziel-Element, das Ziel setzt useOlMap mit `map.setTarget(...)`. */
export function createMap(): { map: Map; regions: RegionOutline; players: PlayerLayer } {
	const regions = createRegionOutline()
	const players = createPlayerLayer()
	const map = new Map({
		// Spieler-Marker als oberste Ebene, darunter der Umriss des Gebiets
		layers: [basemap, regions.layer, players.layer],
		view: new View({ center: fromLonLat([13.405, 52.52]), zoom: 13 }),
	})
	return { map, regions, players }
}
