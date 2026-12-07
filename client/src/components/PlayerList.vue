<script setup lang="ts">
import { nextTick, onBeforeUpdate, onUpdated, useTemplateRef, watch } from 'vue'

import type { PlayerEntry } from '@/stores/playerStore'

import { usePlayerNavigation } from '@/composables/usePlayerNavigation'
import { usePlayerFocusStore } from '@/stores/playerFocusStore'
import { usePlayerStore } from '@/stores/playerStore'
import { formatAccuracy, formatAge } from '@/utils/format'

/** Spielerliste als Tastatur-Alternative zu den Markern auf der Karte. */
const store = usePlayerStore()
const focus = usePlayerFocusStore()
const { openPlayer, closePlayer } = usePlayerNavigation()
const root = useTemplateRef<HTMLElement>('root')
const heading = useTemplateRef<HTMLElement>('heading')

function select (entry: PlayerEntry): void {
	// Erneuter Klick auf den ausgewählten Spieler schließt das Detail (passt zu aria-pressed).
	if (focus.focusedPlayerId === entry.id) {
		closePlayer()
	} else {
		openPlayer(entry.id)
	}
}

// Detail geschlossen (X, Esc, Browser-Zurück): Fokus zurück auf den Button des Spielers.
// Auch wenn das Detail per Marker geöffnet wurde: Der Marker im Canvas ist nicht fokussierbar,
// sein Listen-Button ist die Tastatur-Entsprechung.
// Erst nach dem Rendern, am Handy ist die Liste bis dahin per display: none ausgeblendet.
// Nur wenn der Fokus mit dem Detail verschwunden ist, sonst würde er jemandem weggenommen.
watch(
	() => focus.focusedPlayerId,
	async (next, previous) => {
		if (next !== null || previous === null) {
			return
		}
		await nextTick()
		const active = document.activeElement
		if (active !== null && active !== document.body) {
			return
		}
		const button = root.value?.querySelector<HTMLButtonElement>(
			`button[data-player-id="${CSS.escape(previous)}"]`,
		)
		// Spieler weg oder Liste eingeklappt (Button unsichtbar): wenigstens in der Liste landen
		;(button && button.offsetParent !== null ? button : heading.value)?.focus()
	},
)

// Sortiert sich die Liste um (Spieler wird live/inaktiv), verschiebt Vue die Zeilen per insertBefore.
// Der Browser nimmt dabei der verschobenen Zeile den Fokus, er landet auf <body> und der
// Screenreader verliert seine Stelle. Darum den Fokus nach dem Rendern wieder auf dieselbe Zeile setzen,
// bzw. auf die Überschrift, wenn der Spieler ganz verschwunden ist.
let focusedRowId: string | null = null

onBeforeUpdate(() => {
	const active = document.activeElement
	focusedRowId =
		active instanceof HTMLButtonElement && root.value?.contains(active) ? (active.dataset.playerId ?? null) : null
})

onUpdated(() => {
	if (focusedRowId === null || document.activeElement !== document.body) {
		return
	}
	const button = root.value?.querySelector<HTMLButtonElement>(
		`button[data-player-id="${CSS.escape(focusedRowId)}"]`,
	)
	;(button ?? heading.value)?.focus()
})
</script>

<template>
	<section
		id="player-list"
		ref="root"
		class="player-list"
		aria-labelledby="player-list-title"
	>
		<header class="player-list__head">
			<h2
				id="player-list-title"
				ref="heading"
				class="section-label"
				tabindex="-1"
			>
				Players
			</h2>
			<p class="player-list__counts">
				{{ store.counts.live }} live · {{ store.counts.inactive }} inactive
			</p>
		</header>

		<ul class="player-list__items">
			<li
				v-for="entry in store.entries"
				:key="entry.id"
			>
				<button
					type="button"
					class="row"
					:class="{ 'is-self': entry.isSelf, 'is-inactive': !entry.live }"
					:aria-pressed="focus.focusedPlayerId === entry.id"
					:data-player-id="entry.id"
					@click="select(entry)"
				>
					<span
						class="row__dot"
						aria-hidden="true"
					/>
					<span class="row__text">
						<span class="row__name">{{ entry.isSelf ? `${entry.name} (You)` : entry.name }}</span>
						<!--
							Alter und Genauigkeit ändern sich jede Sekunde. Gehörten sie zum Namen des Buttons,
							würde der Screenreader die fokussierte Zeile ständig neu vorlesen. Die Werte stehen im Detail.
						-->
						<span
							class="row__meta"
							aria-hidden="true"
						>
							{{ formatAge(entry.ageMs) }} · {{ formatAccuracy(entry.accuracy) }}
						</span>
					</span>
					<span class="row__tag">{{ entry.live ? 'Live' : 'Inactive' }}</span>
				</button>
			</li>
		</ul>

		<p
			v-if="store.counts.live + store.counts.inactive === 0"
			class="player-list__empty"
		>
			No other players on the map yet.
		</p>
	</section>
</template>

<style scoped>
.player-list__head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 16px;
	padding: 16px 16px 8px;
}

/* Fokus nur als Rückfall per Skript (Spieler weg), die Überschrift ist nicht bedienbar. */
.player-list__head h2:focus {
	outline: none;
}

.player-list__counts {
	font-size: 0.875rem;
	line-height: 1.43;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
}

.player-list__items {
	margin: 0;
	padding: 0;
	list-style: none;
}

.player-list__empty {
	padding: 8px 16px 16px;
	font-size: 0.875rem;
	line-height: 1.43;
	color: var(--muted);
}

.row {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr) auto;
	align-items: center;
	gap: 16px;
	width: 100%;
	min-height: 64px;
	padding: 8px 16px;
	border: 0;
	background: transparent;
	text-align: left;
	cursor: pointer;
	transition: background-color 150ms ease-out;
}

.row:hover {
	background: var(--raised);
}

/* Fokusrahmen nach innen, sonst schneidet ihn der scrollende Container ab */
.row:focus-visible {
	outline-offset: -2px;
}

.row__dot {
	width: 14px;
	height: 14px;
	border-radius: 999px;
	background: var(--hl);
}

.is-self .row__dot {
	background: var(--accent);
	box-shadow: inset 0 0 0 3px var(--ink);
}

.is-inactive:not(.is-self) .row__dot {
	background: transparent;
	box-shadow: inset 0 0 0 3px var(--muted);
}

.row__text {
	display: flex;
	flex-direction: column;
	min-width: 0;
}

.row__name {
	overflow: hidden;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.row__meta {
	font-size: 0.875rem;
	line-height: 1.43;
	color: var(--muted);
	font-variant-numeric: tabular-nums;
}

.row__tag {
	padding: 2px 8px;
	border: 1px solid var(--hl);
	border-radius: 6px;
	background: var(--hl);
	color: var(--on-hl);
	font-size: 0.75rem;
	line-height: 1.33;
	font-weight: 600;
}

.is-inactive .row__tag {
	border-color: var(--border);
	background: transparent;
	color: var(--muted);
}

/*
 * Ausgewählt: --soft mit --on-accent (12,4 : 1). --soft und --on-accent bleiben im Dark-Mode gleich,
 * --muted wird dort hell (≈ 1,3 : 1 auf --soft). Deshalb hier aller Text und der Inaktiv-Ring in --on-accent.
 */
.row[aria-pressed='true'] {
	background: var(--soft);
	color: var(--on-accent);
}

.row[aria-pressed='true'] .row__meta,
.row[aria-pressed='true'].is-inactive .row__tag {
	color: var(--on-accent);
	border-color: var(--on-accent);
}

.row[aria-pressed='true'].is-inactive:not(.is-self) .row__dot {
	box-shadow: inset 0 0 0 3px var(--on-accent);
}

.row[aria-pressed='true'].is-self .row__dot {
	box-shadow: inset 0 0 0 3px var(--on-accent);
}

@media (min-width: 900px) {
	.player-list__head {
		padding-inline: 24px;
	}

	.row {
		padding-inline: 24px;
	}

	.player-list__empty {
		padding-inline: 24px;
	}
}
</style>
