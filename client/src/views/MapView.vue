<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { RouterView } from 'vue-router'
import 'ol/ol.css'
import { createMap } from '@/map/createMap'
import { useGeolocation } from '@/composables/useGeolocation'
import { usePlayerFocusStore } from '@/stores/playerFocusStore'

const { position } = useGeolocation()
const container = useTemplateRef<HTMLDivElement>('container')
const { map, regionLayers } = createMap()
const playerFocus = usePlayerFocusStore()

watch(
  () => playerFocus.isFocused,
  (visible) => regionLayers.setVisible(visible),
  { immediate: true },
)

onMounted(() => {
  if (container.value) {
    map.setTarget(container.value)
  }
})

onBeforeUnmount(() => {
  map.setTarget(undefined)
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
