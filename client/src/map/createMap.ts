import Map from 'ol/Map'
import View from 'ol/View'
import type LayerGroup from 'ol/layer/Group'
import TileLayer from 'ol/layer/Tile'
import TileWMS from 'ol/source/TileWMS'
import { fromLonLat } from 'ol/proj'
import { createRegionLayers } from './layers'

const basemap = new TileLayer({
	source: new TileWMS({
		url: 'https://sgx.geodatenzentrum.de/wms_topplus_open',
		params: { LAYERS: 'web_grau', FORMAT: 'image/png', TRANSPARENT: false },
		crossOrigin: 'anonymous',
	}),
})

/** Erzeugt die Karte ohne Ziel-Element, das Ziel setzt die View mit `map.setTarget(...)`. */
export function createMap(): { map: Map; regionLayers: LayerGroup } {
	const regionLayers = createRegionLayers()
	const map = new Map({
		layers: [basemap, regionLayers],
		view: new View({ center: fromLonLat([13.405, 52.52]), zoom: 13 }),
	})
	return { map, regionLayers }
}
