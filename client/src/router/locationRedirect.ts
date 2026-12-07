import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

import { useLocationPermissionStore } from '@/stores/locationPermissionStore'
import { usePlayerStore } from '@/stores/playerStore'

/**
 * Wohin muss umgeleitet werden, damit Route und Standortstatus zusammenpassen?
 * Gemeinsam genutzt vom Router-Guard (beim Navigieren) und vom watch in App.vue (bei Statusänderung).
 */
export function locationRedirect (to: RouteLocationNormalized): RouteLocationRaw | undefined {
	const permission = useLocationPermissionStore()
	const player = usePlayerStore()
	const canShowMap = permission.status === 'granted' && player.ownId !== null

	if (to.matched.some((record) => record.meta.requiresLocation)) {
		if (permission.unavailable) {
			return { name: 'location-unavailable' }
		}
		if (!canShowMap) {
			return { name: 'permission' }
		}
		return undefined
	}
	if (to.name === 'permission' && canShowMap) {
		return { name: 'map' }
	}
	if (to.name === 'location-unavailable' && !permission.unavailable) {
		return { name: 'map' }
	}
	return undefined
}
