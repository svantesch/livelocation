import WFS from 'ol/format/WFS'
import type { Extent } from 'ol/extent'
import { bbox as bboxStrategy } from 'ol/loadingstrategy'
import VectorSource from 'ol/source/Vector'

/** Quelle für einen beliebigen WFS (Version 2.0.0, Koordinaten in EPSG:3857). */
export function createWfsSource(url: string, typeName: string): VectorSource {
	return new VectorSource({
		format: new WFS({ version: '2.0.0' }), // liest die GML-3.2-Antwort
		strategy: bboxStrategy, // nur sichtbarer Ausschnitt
		url: (extent: Extent) =>
			`${url}?service=WFS&version=2.0.0&request=GetFeature` +
			`&typeNames=${typeName}&srsName=EPSG:3857` +
			`&bbox=${extent.join(',')},EPSG:3857`,
	})
}
