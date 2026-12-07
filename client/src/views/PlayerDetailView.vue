<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'

import { mapControlsKey } from '@/composables/mapControls'
import { usePlayerNavigation } from '@/composables/usePlayerNavigation'
import { useSheetDrag } from '@/composables/useSheetDrag'
import { usePlayerStore } from '@/stores/playerStore'
import {
	formatAccuracy,
	formatAge,
	formatCoordinates,
	formatName,
	formatSpeed,
} from '@/utils/format'

const route = useRoute()
const store = usePlayerStore()
const mapControls = inject(mapControlsKey, null)
const { closePlayer } = usePlayerNavigation()
const title = useTemplateRef<HTMLElement>('title')
const root = useTemplateRef<HTMLElement>('root')

// Handy hoch: Detail am Griff nach unten wischen schließt es (wie X/Esc, die Tastatur-Alternative).
// Gezogen wird der umgebende Sheet-Container aus MapView, der die Höhe begrenzt und scrollt.
const sheet = computed(() => root.value?.closest<HTMLElement>('.detail') ?? root.value)
const { onPointerDown } = useSheetDrag(sheet, (direction) => {
	if (direction === 'down') {
		closePlayer()
		return true // Sheet verschwindet, nicht erst auf volle Höhe zurückspringen
	}
})

const playerId = computed(() => {
	const id = route.params.playerId
	return typeof id === 'string' ? id : ''
})
const entry = computed(() => store.entryById(playerId.value))
const coordinates = computed(() => (entry.value ? formatCoordinates(entry.value.lat, entry.value.lng) : null))

/** Warum kein Spieler angezeigt wird. */
const missingMessage = computed(() => {
	if (store.paused) {
		return 'No data right now because your location isn’t being sent.'
	}
	if (!store.loaded) {
		return 'Loading data …'
	}
	return 'This player is no longer in the game.'
})

// Beim Öffnen und beim Wechsel zu einem anderen Spieler den Titel fokussieren,
// damit der Screenreader den Namen ansagt.
watch(
	playerId,
	async () => {
		await nextTick()
		title.value?.focus()
	},
	{ immediate: true },
)

function onKeydown (event: KeyboardEvent): void {
	if (event.key === 'Escape' && !event.defaultPrevented) {
		closePlayer()
	}
}

onMounted(() => { document.addEventListener('keydown', onKeydown) })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKeydown) })
</script>

<template>
	<section
		ref="root"
		class="player-detail"
		aria-labelledby="player-detail-title"
	>
		<div
			class="player-detail__grip"
			aria-hidden="true"
			@pointerdown="onPointerDown"
		>
			<span class="player-detail__grip-bar" />
		</div>
		<header class="player-detail__head">
			<div class="player-detail__heading">
				<h2
					id="player-detail-title"
					ref="title"
					class="player-detail__title"
					tabindex="-1"
				>
					<template v-if="entry">
						{{ entry.isSelf ? `${entry.name} (You)` : entry.name }}
					</template>
					<template v-else>
						Player
					</template>
				</h2>
				<p
					v-if="entry"
					class="player-detail__status"
				>
					<span
						class="player-detail__dot"
						:class="{ 'is-inactive': !entry.live }"
						aria-hidden="true"
					/>
					{{ entry.live ? 'Live' : 'Inactive' }} · updated {{ formatAge(entry.ageMs) }}
				</p>
			</div>
			<button
				type="button"
				class="icon-button"
				aria-label="Close details"
				@click="closePlayer"
			>
				<svg
					viewBox="0 0 24 24"
					aria-hidden="true"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
				>
					<path d="M6 6l12 12M18 6L6 18" />
				</svg>
			</button>
		</header>

		<template v-if="entry && coordinates">
			<dl class="facts">
				<div class="fact">
					<dt>State</dt>
					<dd>{{ formatName(entry.region?.state) }}</dd>
				</div>
				<div class="fact">
					<dt>Municipality</dt>
					<dd>{{ formatName(entry.region?.municipality) }}</dd>
				</div>
				<div class="fact fact--wide">
					<dt>Coordinates</dt>
					<dd class="fact__coordinates">
						<span>{{ coordinates.lat }}</span>
						<span>{{ coordinates.lng }}</span>
					</dd>
				</div>
				<div class="fact">
					<dt>Speed</dt>
					<dd>{{ formatSpeed(entry.speed) }}</dd>
				</div>
				<div class="fact">
					<dt>Accuracy</dt>
					<dd>{{ formatAccuracy(entry.accuracy) }}</dd>
				</div>
			</dl>

			<button
				v-if="mapControls"
				type="button"
				class="button-primary player-detail__center"
				@click="mapControls.centerOnPlayer(entry.id)"
			>
				Center on map
			</button>
		</template>

		<p
			v-else
			class="player-detail__missing"
		>
			{{ missingMessage }}
		</p>
	</section>
</template>

<style scoped>
.player-detail {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 12px 16px 16px;
}

/* Zieh-Fläche über die ganze Breite (Padding der Section ausgeglichen), sichtbar nur der Balken */
.player-detail__grip {
	display: flex;
	justify-content: center;
	align-items: center;
	min-height: 32px;
	margin: -12px -16px -8px;
	cursor: grab;
	touch-action: none;
	user-select: none;
}

.player-detail__grip-bar {
	width: 40px;
	height: 4px;
	border-radius: 999px;
	background: var(--border);
}

.player-detail__head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 16px;
}

.player-detail__heading {
	min-width: 0;
}

.player-detail__title {
	font-size: 1.875rem;
	line-height: 1.2;
	font-weight: 600;
	letter-spacing: -0.01em;
	overflow-wrap: anywhere;
}

/* Fokus nur per Skript, damit der Screenreader den Namen ansagt; die Überschrift ist nicht bedienbar. */
.player-detail__title:focus {
	outline: none;
}

.player-detail__status {
	display: flex;
	align-items: center;
	gap: 8px;
	margin-top: 4px;
	font-size: 0.875rem;
	line-height: 1.43;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
}

.player-detail__dot {
	flex: none;
	width: 8px;
	height: 8px;
	border-radius: 999px;
	background: var(--hl);
}

.player-detail__dot.is-inactive {
	background: transparent;
	box-shadow: inset 0 0 0 2px var(--muted);
}

.facts {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	column-gap: 16px;
	margin: 0;
}

.fact {
	padding: 12px 0;
	border-top: 1px solid var(--border);
}

.fact--wide {
	grid-column: 1 / -1;
}

.fact dt {
	font-size: 0.75rem;
	line-height: 1.33;
	letter-spacing: 0.01em;
	color: var(--muted);
}

.fact dd {
	margin: 2px 0 0;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

.fact__coordinates {
	display: flex;
	flex-direction: column;
	font-size: 1.5rem;
	line-height: 1.17;
	font-weight: 700;
}

.player-detail__missing {
	color: var(--muted);
}

/* Handy quer: Detail steht als Spalte am Rand, ohne Sheet-Griff */
@media (max-width: 899px) and (max-height: 500px) and (orientation: landscape) {
	.player-detail__grip {
		display: none;
	}
}

@media (min-width: 900px) {
	.player-detail {
		padding: 20px 24px 24px;
	}

	.player-detail__grip,
	.player-detail__center {
		display: none;
	}

	.player-detail__title {
		font-size: 1.375rem;
		line-height: 1.27;
	}

	.fact__coordinates {
		font-size: 2.5rem;
		line-height: 1.15;
	}
}
</style>
