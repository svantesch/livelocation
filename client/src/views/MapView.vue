<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { RouterView } from 'vue-router'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import TileWMS from 'ol/source/TileWMS'
import { fromLonLat } from 'ol/proj'
import 'ol/ol.css'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import WFS from 'ol/format/WFS'
import { bbox as bboxStrategy } from 'ol/loadingstrategy'
import { Style, Stroke, Fill } from 'ol/style'

const container = useTemplateRef<HTMLDivElement>('container')

const basemap = new TileLayer({
  source: new TileWMS({
    url: 'https://sgx.geodatenzentrum.de/wms_topplus_open',
    params: { LAYERS: 'web_grau', FORMAT: 'image/png', TRANSPARENT: false },
    crossOrigin: 'anonymous',
  }),
})

const WFS_URL = 'https://sgx.geodatenzentrum.de/wfs_vg250'

function createSource(typeName) {
  return new VectorSource({
    format: new WFS({ version: '2.0.0' }), // liest die GML-3.2-Antwort
    strategy: bboxStrategy, // nur sichtbarer Ausschnitt
    url: (extent) =>
      `${WFS_URL}?service=WFS&version=2.0.0&request=GetFeature` +
      `&typeNames=${typeName}&srsName=EPSG:3857` +
      `&bbox=${extent.join(',')},EPSG:3857`,
  })
}

import { Style, Stroke, Fill, Text } from 'ol/style'

// Farben aus deinem Design (Light Mode)
const BORDER = '#5f858f'
const HL = '#9e5d9a'

// Normale Grenze: gestrichelt, dezent
const baseStyle = new Style({
  stroke: new Stroke({ color: BORDER, width: 1.5, lineDash: [6, 4] }),
  fill: new Fill({ color: 'rgba(0, 0, 0, 0)' }), // unsichtbar, aber klickbar
})

// Hervorgehobener Kreis (z. B. der der ausgewählten Person)
const highlightStyle = new Style({
  stroke: new Stroke({ color: HL, width: 2.5 }),
  fill: new Fill({ color: 'rgba(158, 93, 154, 0.08)' }),
})

// Bundesländer: nur beim Herauszoomen
const states = new VectorLayer({
  source: createSource('vg250_lan'),
  maxZoom: 9,
  style: baseStyle,
})

// Landkreise: erst ab mittlerem Zoom, sonst wird es zu viel Datenmenge
const districts = new VectorLayer({
  source: createSource('vg250_krs'),
  minZoom: 9,
  maxZoom: 11,
  style: highlightStyle,
})

const communities = new VectorLayer({
  source: createSource('vg250_gem'),
  minZoom: 11,
  style: highlightStyle,
})

const map = new Map({
  target: 'map',
  layers: [basemap, states, districts, communities],
  view: new View({ center: fromLonLat([13.405, 52.52]), zoom: 13 }),
})

onMounted(() => {
  if (container.value) {
    map.setTarget(container.value)
  }
})

onBeforeUnmount(() => {
  map.setTarget(null)
})
</script>

<template>
  <main>
    <RouterView />
    <div ref="container" class="map"></div>
  </main>
</template>

<style scoped>
main {
  height: 100dvh;
}

.map {
  width: 100%;
  height: 100%;
}
</style>
