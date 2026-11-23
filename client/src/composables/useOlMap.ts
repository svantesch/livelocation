import { onBeforeUnmount, onMounted, onScopeDispose, watch } from 'vue'
import type { Ref } from 'vue'
import { useRouter } from 'vue-router'
import { fromLonLat } from 'ol/proj'
import type { PositionInput } from '@shared/types'
import { createMap } from '@/map/createMap'
import { onColorSchemeChange } from '@/map/tokens'
import { usePlayerFocusStore } from '@/stores/playerFocusStore'
import { usePlayerStore } from '@/stores/playerStore'

/**
 * Verbindet die OpenLayers-Karte mit Stores und Router:
 * Marker aus dem playerStore, Fokus aus dem playerFocusStore, Klick öffnet player-detail.
 */
export function useOlMap(container: Ref<HTMLElement | null>, position: Ref<PositionInput | null>): void {
	const router = useRouter()
	const playerStore = usePlayerStore()
	const playerFocus = usePlayerFocusStore()
	const { map, regionLayers, players } = createMap()

	// Grenzen nur zeigen, wenn ein Spieler fokussiert ist
	watch(
		() => playerFocus.isFocused,
		(visible) => regionLayers.setVisible(visible),
		{ immediate: true },
	)

	watch(
		() => [playerStore.players, playerStore.ownId] as const,
		([list, ownId]) => players.setPlayers(list, ownId),
		{ immediate: true },
	)

	watch(
		() => playerFocus.focusedPlayerId,
		(id) => players.setFocused(id),
		{ immediate: true },
	)

	// Eigener Marker aus der lokalen Position; beim ersten Fix einmal dorthin zentrieren.
	let centered = false
	watch(
		[position, () => playerStore.ownName],
		([next, name]) => {
			players.setSelf(next, name)
			if (next && !centered) {
				centered = true
				map.getView().setCenter(fromLonLat([next.lng, next.lat]))
			}
		},
		{ immediate: true },
	)

	map.on('singleclick', (event) => {
		const playerId = players.playerIdAt(map, event.pixel)
		if (playerId) {
			void router.push({ name: 'player-detail', params: { playerId } })
		}
	})

	map.on('pointermove', (event) => {
		if (event.dragging) {
			return
		}
		const target = map.getTargetElement()
		if (target) {
			target.style.cursor = players.playerIdAt(map, event.pixel) ? 'pointer' : ''
		}
	})

	const stopColorListener = onColorSchemeChange(() => players.refreshColors())

	onMounted(() => {
		if (container.value) {
			map.setTarget(container.value)
		}
	})

	onBeforeUnmount(() => {
		map.setTarget(undefined)
	})

	onScopeDispose(() => {
		stopColorListener()
		players.dispose()
	})
}
