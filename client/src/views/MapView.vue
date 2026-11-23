<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { RouterView } from 'vue-router'
import 'ol/ol.css'
import LiveStatus from '@/components/LiveStatus.vue'
import { useGeolocation } from '@/composables/useGeolocation'
import { useLiveTracking } from '@/composables/useLiveTracking'
import { useOlMap } from '@/composables/useOlMap'

const container = useTemplateRef<HTMLDivElement>('container')
const { position } = useGeolocation()
useLiveTracking(position)
useOlMap(container, position)
</script>

<template>
  <main>
    <RouterView />
    <LiveStatus />
    <div ref="container" class="map"></div>
  </main>
</template>

<style scoped>
main {
  position: relative;
  height: 100dvh;
}

.map {
  width: 100%;
  height: 100%;
}
</style>
