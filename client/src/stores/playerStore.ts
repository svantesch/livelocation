import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { Player } from '@shared/types'
import { fetchPlayers, joinGame } from '@/api/players'

export const usePlayerStore = defineStore('player', () => {
	const ownId = ref<string | null>(null)
	const players = ref<Player[]>([])

	async function join(name: string): Promise<void> {
		ownId.value = (await joinGame(name)).id
	}

	async function refresh(): Promise<void> {
		if (ownId.value) {
			players.value = await fetchPlayers(ownId.value)
		}
	}

	return { ownId, players, join, refresh }
})
