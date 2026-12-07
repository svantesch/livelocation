import { useRoute, useRouter } from 'vue-router'

import { runInBackground } from '@/utils/runInBackground'

/** Öffnen und Schließen von `player-detail`, gemeinsam für Liste, Marker und Detail-Panel. */
export function usePlayerNavigation (): {
	openPlayer: (playerId: string) => void
	closePlayer: () => void
} {
	const router = useRouter()
	const route = useRoute()

	/** Von der Karte aus neuer Verlaufseintrag; zwischen Spielern ersetzen, damit „Zurück“ nicht durch alle springt. */
	function openPlayer (playerId: string): void {
		const target = { name: 'player-detail', params: { playerId } } as const
		runInBackground(route.name === 'player-detail' ? router.replace(target) : router.push(target))
	}

	/** Nur zurückgehen, wenn man von der Karte kam. Beim Direktlink würde `back()` die App verlassen. */
	function closePlayer (): void {
		const state: unknown = window.history.state
		const back = typeof state === 'object' && state !== null && 'back' in state ? state.back : null
		if (typeof back === 'string' && router.resolve(back).name === 'map') {
			router.back()
			return
		}
		runInBackground(router.replace({ name: 'map' }))
	}

	return { openPlayer, closePlayer }
}
