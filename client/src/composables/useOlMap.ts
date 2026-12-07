import type { Coordinate } from 'ol/coordinate'
import type { Ref } from 'vue'

import { boundingExtent } from 'ol/extent'
import { fromLonLat } from 'ol/proj'
import { onBeforeUnmount, onMounted, onScopeDispose, watch } from 'vue'

import { createMap } from '@/map/createMap'
import { prefersReducedMotion } from '@/map/motion'
import { onColorSchemeChange } from '@/map/tokens'
import { usePlayerFocusStore } from '@/stores/playerFocusStore'
import { usePlayerStore } from '@/stores/playerStore'

import type { MapControls } from './mapControls'

import { usePlayerNavigation } from './usePlayerNavigation'

/** Beim Fokussieren mindestens so weit heranzoomen. */
const FOCUS_MIN_ZOOM = 15
const FOCUS_ANIMATION_MS = 400
/** Klick auf ein Cluster zoomt höchstens so weit; stehen alle auf derselben Stelle, bleibt die Zahl. */
const CLUSTER_MAX_ZOOM = 18
const CLUSTER_PADDING_PX = 80

/**
 * Verbindet die OpenLayers-Karte mit Stores und Router:
 * Marker aus dem playerStore, Fokus aus dem playerFocusStore, Klick öffnet player-detail.
 */
export function useOlMap (container: Ref<HTMLElement | null>): MapControls {
	const { openPlayer } = usePlayerNavigation()
	const playerStore = usePlayerStore()
	const playerFocus = usePlayerFocusStore()
	const { map, regions, players } = createMap()

	/** Karte auf einen Spieler schwenken; `false`, solange es noch keinen Marker gibt. */
	function flyTo (playerId: string): boolean {
		const center = players.coordinateOf(playerId)
		if (!center) {
			return false
		}
		const view = map.getView()
		const zoom = Math.max(view.getZoom() ?? FOCUS_MIN_ZOOM, FOCUS_MIN_ZOOM)
		if (prefersReducedMotion()) {
			view.setCenter(center)
			view.setZoom(zoom)
		} else {
			view.animate({ center, zoom, duration: FOCUS_ANIMATION_MS })
		}
		return true
	}

	/** Auf die Mitglieder eines Clusters zoomen, bis sie sich (wenn möglich) trennen. */
	function zoomToCluster (coordinates: Coordinate[]): void {
		const padding = Array<number>(4).fill(CLUSTER_PADDING_PX)
		map.getView().fit(boundingExtent(coordinates), {
			padding,
			maxZoom: CLUSTER_MAX_ZOOM,
			duration: prefersReducedMotion() ? undefined : FOCUS_ANIMATION_MS,
		})
	}

	// staleIds ändert sich mit der Uhr im Store, so werden Marker auch ohne neue Daten nach 30 s grau.
	watch(
		() => [playerStore.players, playerStore.ownId, playerStore.staleIds] as const,
		([list, ownId, staleIds]) => { players.setPlayers(list, ownId, staleIds) },
		{ immediate: true },
	)

	// Eigener Marker aus der lokalen Position; beim ersten Fix einmal dorthin zentrieren,
	// außer es ist schon ein Spieler fokussiert (Direktlink), dann gewinnt der.
	let centered = false
	watch(
		[() => playerStore.ownPosition, () => playerStore.ownName],
		([next, name]) => {
			players.setSelf(next, name)
			if (next && !centered) {
				centered = true
				if (!playerFocus.isFocused) {
					map.getView().setCenter(fromLonLat([next.lng, next.lat]))
				}
			}
		},
		{ immediate: true },
	)

	watch(
		() => playerFocus.focusedPlayerId,
		(id) => { players.setFocused(id) },
		{ immediate: true },
	)

	// Zum fokussierten Spieler schwenken, einmal pro Fokus. Beim Direktlink gibt es den Marker
	// erst nach der ersten Abfrage, deshalb auch auf neue Daten reagieren.
	let flownTo: string | null = null
	watch(
		[() => playerFocus.focusedPlayerId, () => playerStore.players, () => playerStore.ownPosition],
		([id]) => {
			if (id === null) {
				flownTo = null
			} else if (id !== flownTo && flyTo(id)) {
				flownTo = id
			}
		},
		{ immediate: true },
	)

	// Umriss des Gebiets (Bundesland, Kreis oder Gemeinde je nach Zoom), in dem der ausgewählte Spieler steht.
	// Läuft nach den Marker-Watches, damit coordinateOf schon die neue Position kennt.
	function updateOutline (): void {
		const id = playerFocus.focusedPlayerId
		regions.update(id === null ? null : players.coordinateOf(id), map.getView().getZoom())
	}
	watch(
		[() => playerFocus.focusedPlayerId, () => playerStore.players, () => playerStore.ownPosition],
		updateOutline,
		{ immediate: true },
	)
	map.getView().on('change:resolution', updateOutline)

	map.on('singleclick', (event) => {
		const hit = players.markerAt(map, event.pixel)
		if (hit?.kind === 'player') {
			openPlayer(hit.id)
		} else if (hit?.kind === 'cluster') {
			zoomToCluster(hit.coordinates)
		}
	})

	map.on('pointermove', (event) => {
		if (event.dragging) {
			return
		}
		const target = map.getTargetElement()
		if (target) {
			target.style.cursor = players.markerAt(map, event.pixel) ? 'pointer' : ''
		}
	})

	const stopColorListener = onColorSchemeChange(() => {
		players.refreshColors()
		regions.refreshColors()
	})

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

	return {
		centerOnPlayer: (playerId) => {
			flyTo(playerId)
		},
	}
}
