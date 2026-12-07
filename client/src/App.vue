<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'

import { locationRedirect } from '@/router/locationRedirect'
import { useLocationPermissionStore } from '@/stores/locationPermissionStore'
import { usePlayerStore } from '@/stores/playerStore'
import { runInBackground } from '@/utils/runInBackground'

const route = useRoute()
const router = useRouter()
const permission = useLocationPermissionStore()
const player = usePlayerStore()

// Ändert sich der Standortstatus, während eine Seite offen ist, passend umleiten.
// replace statt push, damit der Zurück-Button nicht zwischen Karte und Hinweisseite pendelt.
watch(
	() => [permission.status, permission.unavailable, player.ownId],
	() => {
		const target = locationRedirect(route)
		if (target) {
			runInBackground(router.replace(target))
		}
	},
)
</script>

<template>
	<RouterView />
</template>
