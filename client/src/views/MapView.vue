<script setup lang="ts">
import { provide, ref, useTemplateRef, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import 'ol/ol.css'

import LiveStatus from '@/components/LiveStatus.vue'
import PlayerList from '@/components/PlayerList.vue'
import { mapControlsKey } from '@/composables/mapControls'
import { useGeolocation } from '@/composables/useGeolocation'
import { useLiveTracking } from '@/composables/useLiveTracking'
import { useOlMap } from '@/composables/useOlMap'
import { useOwnRegion } from '@/composables/useOwnRegion'
import { usePageHeading } from '@/composables/usePageHeading'
import { useSheetDrag } from '@/composables/useSheetDrag'
import { usePlayerFocusStore } from '@/stores/playerFocusStore'
import { usePlayerStore } from '@/stores/playerStore'

const container = useTemplateRef<HTMLDivElement>('container')
const playerStore = usePlayerStore()
const playerFocus = usePlayerFocusStore()
const { position } = useGeolocation()
useLiveTracking(position)
watch(position, (next) => { playerStore.setOwnPosition(next) }, { immediate: true })
useOwnRegion()
provide(mapControlsKey, useOlMap(container))

// Seitentitel: bei offenem Detail der Spieler, sonst die Karte. Nach dem Beitritt Fokus auf den App-Titel.
const route = useRoute()
const appTitle = useTemplateRef<HTMLElement>('appTitle')
usePageHeading(appTitle, () => {
	const id = route.params.playerId
	if (route.name !== 'player-detail' || typeof id !== 'string') {
		return 'Map'
	}
	const entry = playerStore.entryById(id)
	if (!entry) {
		return 'Player'
	}
	return entry.isSelf ? `${entry.name} (You)` : entry.name
})

/** Sprunglink: direkt auf die Karte, ohne Hash in der URL (der Router soll davon nichts merken). */
function focusMap (): void {
	container.value?.focus()
}

// Handy hoch: Liste per Wischen am Griff ein- und ausklappen; der Griff ist zugleich der Button dafür.
const panel = useTemplateRef<HTMLElement>('panel')
const listCollapsed = ref(false)
const listDrag = useSheetDrag(panel, (direction) => {
	listCollapsed.value = direction === 'down'
})

function toggleList (): void {
	// Nach einem Wisch hat onSwipe schon entschieden, der folgende click zählt nicht.
	if (!listDrag.wasDragged()) {
		listCollapsed.value = !listCollapsed.value
	}
}
</script>

<template>
	<main
		class="layout"
		:class="{ 'is-detail-open': playerFocus.isFocused }"
	>
		<!--
			App-Titel vor dem Sprunglink: Nach dem Beitritt liegt der Fokus auf dem Titel, der nächste Tab
			landet so auf dem Sprunglink. Außerhalb des Sheets, damit es auch bei offenem Detail am Handy ein h1 gibt.
		-->
		<header class="app-head">
			<h1
				id="app-title"
				ref="appTitle"
				class="app-head__title"
				tabindex="-1"
			>
				Live Location
			</h1>
		</header>
		<a
			class="skip-link"
			href="#map"
			@click.prevent="focusMap"
		>Skip to map</a>
		<aside
			ref="panel"
			class="panel"
			:class="{ 'is-collapsed': listCollapsed }"
		>
			<button
				type="button"
				class="panel__grip"
				aria-label="Player list"
				:aria-expanded="!listCollapsed"
				aria-controls="player-list"
				@click="toggleList"
				@pointerdown="listDrag.onPointerDown"
			>
				<span
					class="panel__grip-bar"
					aria-hidden="true"
				/>
			</button>
			<PlayerList />
		</aside>

		<RouterView v-slot="{ Component }">
			<div
				v-if="Component"
				class="detail"
			>
				<component :is="Component" />
			</div>
		</RouterView>

		<div class="map-area">
			<LiveStatus />
			<!--
				Mit Fokus bedienen die eingebauten OpenLayers-Tasten die Karte (Pfeile verschieben, +/− zoomen).
				role="application", damit Screenreader die Pfeiltasten an die Karte durchreichen.
			-->
			<div
				id="map"
				ref="container"
				class="map"
				tabindex="0"
				role="application"
				aria-label="Map"
				aria-describedby="map-keys"
			/>
			<!-- aria-hidden: Der Screenreader bekommt den Text als Beschreibung der Karte, nicht noch einmal im Lesemodus. -->
			<p
				id="map-keys"
				class="map-keys"
				aria-hidden="true"
			>
				Arrow keys pan the map, plus and minus zoom. Select players from the player list.
			</p>
		</div>
	</main>
</template>

<style scoped>
/*
 * Handy hoch: Karte oben, darunter das Sheet. Die Karte endet über dem Sheet, so liegt ihre Mitte
 * (Zentrieren) im sichtbaren Teil und die Attribution sitzt direkt über dem Sheet.
 * Das Detail ersetzt den Sheet-Inhalt, die Liste ist dann per CSS ausgeblendet.
 */
.layout {
	display: grid;
	grid-template-rows: minmax(0, 1fr) auto;
	grid-template-areas:
		'map'
		'sheet';
	height: 100dvh;
	overflow: hidden;
}

.map-area {
	position: relative;
	grid-area: map;
	min-height: 0;
}

.map {
	position: relative;
	width: 100%;
	height: 100%;
}

/* Fokusrahmen als eigene Ebene über der Karte: ein normales outline läge unter dem OpenLayers-Viewport */
.map:focus-visible {
	outline: none;
}

.map:focus-visible::after {
	content: '';
	position: absolute;
	/* Handy hoch: unten nicht unter den 20 px, die das Sheet in die Karte ragt */
	inset: 0 0 20px;
	z-index: 1;
	border: 3px solid var(--focus);
	pointer-events: none;
}

/* Tasten-Hinweis: für Screenreader immer da (aria-describedby), sichtbar nur bei Tastaturfokus auf der Karte */
.map-keys {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.map:focus-visible + .map-keys {
	left: 16px;
	right: 16px;
	/* Handy hoch: über den 20 px, die das Sheet in die Karte ragt */
	bottom: 36px;
	z-index: 6;
	width: auto;
	max-width: 30rem;
	height: auto;
	margin-inline: auto;
	padding: 12px 16px;
	overflow: visible;
	clip-path: none;
	white-space: normal;
	border: 1px solid var(--border);
	border-radius: var(--radius-control);
	background: var(--surface);
	color: var(--ink);
	font-size: 0.875rem;
	line-height: 1.43;
	font-weight: 500;
	box-shadow: 0 4px 16px rgb(11 17 20 / 0.12);
	pointer-events: none;
}

.panel,
.detail {
	position: relative;
	z-index: 1;
	grid-area: sheet;
	max-height: 50dvh;
	/* Sheet-Ecken ragen 20 px über die Karte */
	margin-top: -20px;
	overflow-y: auto;
	overscroll-behavior: contain;
	border-top: 1px solid var(--border);
	border-radius: var(--radius-panel) var(--radius-panel) 0 0;
	background: var(--surface);
	box-shadow: 0 -4px 16px rgb(11 17 20 / 0.12);
}

.panel {
	display: flex;
	flex-direction: column;
}

.detail {
	max-height: 70dvh;
}

.is-detail-open .panel {
	display: none;
}

/* Griff: ganze Breite × 44 px als Touch-Ziel, sichtbar nur der 40×4-Balken */
.panel__grip {
	display: flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 100%;
	min-height: 44px;
	padding: 0;
	border: 0;
	background: transparent;
	cursor: grab;
	/* Der Browser soll beim Ziehen nicht scrollen oder markieren */
	touch-action: none;
	user-select: none;
}

.panel__grip:focus-visible {
	outline-offset: -2px;
	border-radius: var(--radius-panel) var(--radius-panel) 0 0;
}

.panel__grip-bar {
	width: 40px;
	height: 4px;
	border-radius: 999px;
	background: var(--border);
}

/* Eingeklappt (nur Handy hoch): nur Griff und Kopfzeile, die Zeilen sind auch für Tastatur und Screenreader weg */
@media (max-width: 899px) and (orientation: portrait), (max-width: 899px) and (min-height: 501px) {
	.panel.is-collapsed :deep(.player-list__items),
	.panel.is-collapsed :deep(.player-list__empty) {
		display: none;
	}
}

/* Am Handy kein sichtbarer App-Titel, er bleibt für Screenreader erhalten. */
.app-head {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

/* Fokus nur per Skript nach dem Beitritt, damit der Screenreader die Seite ansagt; nicht bedienbar. */
.app-head__title:focus {
	outline: none;
}

.app-head__title {
	font-size: 1.125rem;
	line-height: 1.33;
	font-weight: 700;
	letter-spacing: -0.01em;
}

/* Handy quer: zu wenig Höhe für ein Sheet, deshalb Spalte rechts. */
@media (max-width: 899px) and (max-height: 500px) and (orientation: landscape) {
	.map:focus-visible::after {
		inset: 0;
	}

	.map:focus-visible + .map-keys {
		bottom: 16px;
	}

	.layout {
		grid-template-rows: minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr) minmax(280px, 40%);
		grid-template-areas: 'map sheet';
	}

	.panel,
	.detail {
		max-height: none;
		margin-top: 0;
		border-top: 0;
		border-left: 1px solid var(--border);
		border-radius: 0;
		box-shadow: none;
	}

	.panel__grip {
		display: none;
	}
}

/* Desktop: Sidebar links, Karte rechts, Detail als Panel unten links auf der Karte. */
@media (min-width: 900px) {
	.map:focus-visible::after {
		inset: 0;
	}

	.map:focus-visible + .map-keys {
		bottom: 16px;
	}

	.layout {
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-columns: minmax(340px, 420px) minmax(0, 1fr);
		grid-template-areas:
			'head map'
			'sidebar map';
	}

	.panel {
		grid-area: sidebar;
		max-height: none;
		margin-top: 0;
		padding-top: 0;
		border-top: 0;
		border-right: 1px solid var(--border);
		border-radius: 0;
		box-shadow: none;
	}

	.is-detail-open .panel {
		display: flex;
	}

	.panel__grip {
		display: none;
	}

	/* Titel oben in der Sidebar-Spalte, optisch Teil der Sidebar */
	.app-head {
		position: static;
		grid-area: head;
		width: auto;
		height: auto;
		overflow: visible;
		clip-path: none;
		padding: 20px 24px 16px;
		border-right: 1px solid var(--border);
		border-bottom: 1px solid var(--border);
		background: var(--surface);
	}

	.detail {
		grid-area: map;
		z-index: 5;
		align-self: end;
		justify-self: start;
		width: 340px;
		max-height: calc(100% - 56px);
		/* Abstand nach unten lässt Platz für die Attribution */
		margin: 16px 16px 40px;
		border: 1px solid var(--border);
		border-radius: var(--radius-panel);
		box-shadow: 0 8px 24px rgb(11 17 20 / 0.16);
	}
}
</style>
