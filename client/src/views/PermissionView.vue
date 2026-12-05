<script setup lang="ts">
import { ref } from 'vue'
import StatusScreen from '@/components/StatusScreen.vue'
import { ApiError } from '@/api/players'
import { useLocationPermissionStore } from '@/stores/locationPermissionStore'
import { usePlayerStore } from '@/stores/playerStore'
import { loadLastName } from '@/utils/savedSession'

const permission = useLocationPermissionStore()
const player = usePlayerStore()

// Nach abgelaufenem Beitritt im selben Tab steht der bisherige Name schon drin.
const name = ref(loadLastName())
const busy = ref(false)
const error = ref<string | null>(null)

// Die Navigation zur Karte übernimmt der watch in App.vue, sobald Freigabe und Beitritt da sind.
async function share(): Promise<void> {
	error.value = null
	busy.value = true
	// Standortabfrage zuerst und direkt im Handler starten (Safari braucht die Nutzergeste).
	const located = permission.status === 'granted' ? Promise.resolve() : permission.request()
	try {
		await Promise.all([located, player.ownId ? Promise.resolve() : player.join(name.value.trim())])
	} catch (caught) {
		error.value =
			caught instanceof ApiError
				? caught.message
				: 'Server nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.'
	} finally {
		busy.value = false
	}
}

async function retry(): Promise<void> {
	busy.value = true
	await permission.request()
	busy.value = false
}
</script>

<template>
	<StatusScreen v-if="permission.status === 'denied'" title="Standort blockiert" tone="hl">
		<template #lead>
			Dein Browser gibt den Standort nicht frei. Ohne eigenen Standort kannst du die anderen
			nicht sehen. Nach einer Ablehnung fragt der Browser nicht erneut, du musst die Freigabe
			selbst ändern.
		</template>

		<section class="steps" aria-labelledby="steps-title">
			<h2 id="steps-title" class="section-label">So gibst du den Standort frei</h2>
			<ol class="steps__list">
				<li>Tippe in der Adressleiste auf das Schloss- oder Einstellungssymbol neben der Adresse.</li>
				<li>Stelle „Standort“ auf „Erlauben“.</li>
				<li>Komm hierher zurück und tippe auf „Erneut versuchen“.</li>
			</ol>
		</section>

		<button class="button-primary" type="button" :disabled="busy" @click="retry">
			{{ busy ? 'Wird geprüft …' : 'Erneut versuchen' }}
		</button>
	</StatusScreen>

	<StatusScreen v-else title="Standort live teilen" tone="accent">
		<template #lead>
			Du siehst die anderen Spieler auf der Karte, sobald du deinen eigenen Standort teilst.
		</template>

		<form class="join" @submit.prevent="share">
			<div class="field">
				<label for="display-name" class="field__label">Anzeigename</label>
				<input
					id="display-name"
					v-model="name"
					class="field__input"
					type="text"
					name="name"
					autocomplete="nickname"
					required
					maxlength="30"
					:disabled="busy || player.ownId !== null"
					aria-describedby="display-name-hint"
					:aria-invalid="error !== null"
				/>
				<p id="display-name-hint" class="hint">So sehen dich die anderen, 1 bis 30 Zeichen.</p>
				<p v-if="error" class="field__error" role="alert">{{ error }}</p>
			</div>

			<button class="button-primary" type="submit" :disabled="busy">
				{{ busy ? 'Wird freigegeben …' : 'Standort freigeben' }}
			</button>
		</form>

		<section aria-labelledby="facts-title">
			<h2 id="facts-title" class="section-label">Gut zu wissen</h2>
			<ul class="facts">
				<li>Dein Standort wird übertragen, solange die Seite geöffnet ist.</li>
				<li>Nur wer selbst teilt, sieht die anderen.</li>
			</ul>
		</section>
	</StatusScreen>
</template>

<style scoped>
.join {
	display: flex;
	flex-direction: column;
	gap: 24px;
}

.field {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.field__label {
	font-weight: 600;
}

.field__input {
	min-height: var(--control-height);
	padding: 0 16px;
	border: 1px solid var(--border);
	border-radius: var(--radius-control);
	background: var(--raised);
	caret-color: var(--accent);
}

.field__input:disabled {
	color: var(--muted);
}

.field__input[aria-invalid='true'] {
	border-color: var(--hl);
	border-width: 2px;
}

.field__error {
	font-size: 0.875rem;
	line-height: 1.43;
	font-weight: 600;
	color: var(--link);
}

.facts,
.steps__list {
	margin: 12px 0 0;
	padding-left: 1.25rem;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.facts {
	color: var(--muted);
}

.steps__list li::marker {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}
</style>
