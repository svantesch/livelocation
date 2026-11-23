import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { Player } from '@shared/types'
import { joinGame } from '@/api/players'

export const usePlayerStore = defineStore('player', () => {
	/** Eigene öffentliche id, zum Erkennen des eigenen Eintrags in `players`. */
	const ownId = ref<string | null>(null)
	/** Geheimes Token für alle Anfragen; wird nie angezeigt oder an andere weitergegeben. */
	const token = ref<string | null>(null)
	/** Eigener Anzeigename, für den eigenen Marker. */
	const ownName = ref<string | null>(null)
	const players = ref<Player[]>([])
	/** Der Server schickt keine Daten, weil die eigene Position älter als 30 s ist (403). */
	const paused = ref(false)
	/** Der Server ist erreichbar. */
	const online = ref(true)

	async function join(name: string): Promise<void> {
		const joined = await joinGame(name)
		token.value = joined.token
		ownId.value = joined.player.id
		ownName.value = joined.player.name
	}

	/** Beitritt verwerfen (z. B. Server kennt das Token nach einem Neustart nicht mehr). */
	function forget(): void {
		ownId.value = null
		token.value = null
		ownName.value = null
		players.value = []
	}

	return { ownId, ownName, token, players, paused, online, join, forget }
})
