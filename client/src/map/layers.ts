import LayerGroup from 'ol/layer/Group'
import VectorLayer from 'ol/layer/Vector'
import { baseStyle, highlightStyle } from './styles'
import { createWfsSource } from './wfs'

const VG250_URL = 'https://sgx.geodatenzentrum.de/wfs_vg250'

/** Alle Region-Layer in einer Gruppe, anfangs unsichtbar. */
export function createRegionLayers(): LayerGroup {
	// Bundesländer: nur beim Herauszoomen
	const states = new VectorLayer({
		source: createWfsSource(VG250_URL, 'vg250_lan'),
		maxZoom: 9,
		style: baseStyle,
	})

	// Landkreise: erst ab mittlerem Zoom, sonst wird es zu viel Datenmenge
	const districts = new VectorLayer({
		source: createWfsSource(VG250_URL, 'vg250_krs'),
		minZoom: 9,
		maxZoom: 11,
		style: highlightStyle,
	})

	const communities = new VectorLayer({
		source: createWfsSource(VG250_URL, 'vg250_gem'),
		minZoom: 11,
		style: highlightStyle,
	})

	return new LayerGroup({ layers: [states, districts, communities], visible: false })
}
