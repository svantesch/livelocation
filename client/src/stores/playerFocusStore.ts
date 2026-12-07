import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** Welcher Spieler gerade fokussiert ist, abgeleitet aus der Route `player-detail`. */
export const usePlayerFocusStore = defineStore('playerFocus', () => {
	const route = useRoute()

	const focusedPlayerId = computed(() => {
		const id = route.params.playerId
		return route.name === 'player-detail' && typeof id === 'string' ? id : null
	})
	const isFocused = computed(() => focusedPlayerId.value !== null)

	return { focusedPlayerId, isFocused }
})
