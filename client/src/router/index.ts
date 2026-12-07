import { createRouter, createWebHistory } from 'vue-router'

import { useLocationPermissionStore } from '@/stores/locationPermissionStore'

import LocationUnavailableView from '../views/LocationUnavailableView.vue'
import MapView from '../views/MapView.vue'
import PermissionView from '../views/PermissionView.vue'
import PlayerDetailView from '../views/PlayerDetailView.vue'
import { locationRedirect } from './locationRedirect'

declare module 'vue-router' {
	interface RouteMeta {
		/** Route braucht freigegebenen Standort und einen Beitritt. */
		requiresLocation?: boolean
	}
}

const router = createRouter({
	history: createWebHistory(import.meta.env.BASE_URL),
	routes: [
		{
			path: '/',
			name: 'map',
			component: MapView,
			meta: { requiresLocation: true },
			children: [
				{
					path: 'player/:playerId',
					name: 'player-detail',
					component: PlayerDetailView,
				},
			],
		},
		{
			path: '/permission',
			name: 'permission',
			component: PermissionView,
		},
		{
			path: '/location-unavailable',
			name: 'location-unavailable',
			component: LocationUnavailableView,
		},
	],
})

// Erst auf die Antwort der Permissions-API warten, sonst blitzt beim Laden mit blockiertem Standort die Karte auf.
router.beforeEach(async (to) => {
	await useLocationPermissionStore().ready
	return locationRedirect(to) ?? true
})

export default router
