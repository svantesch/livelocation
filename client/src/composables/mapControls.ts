import type { InjectionKey } from 'vue'

/** Was die Karte für Komponenten außerhalb von useOlMap anbietet (per provide/inject aus MapView). */
export interface MapControls {
	centerOnPlayer(playerId: string): void
}

export const mapControlsKey: InjectionKey<MapControls> = Symbol('mapControls')
