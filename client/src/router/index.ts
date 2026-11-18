import { createRouter, createWebHistory } from 'vue-router'
import MapView from '../views/MapView.vue'
import PermissionView from '../views/PermissionView.vue'
import LocationUnavailableView from '../views/LocationUnavailableView.vue'
import PlayerDetailView from '../views/PlayerDetailView.vue'

const router = createRouter({
	history: createWebHistory(import.meta.env.BASE_URL),
	routes: [
		{
			path: '/',
			name: 'map',
			component: MapView,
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

export default router
