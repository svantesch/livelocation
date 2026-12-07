<script setup lang="ts">
import { computed } from 'vue'

import { usePlayerStore } from '@/stores/playerStore'

const store = usePlayerStore()

const message = computed(() => {
	if (!store.online) {
		return 'No connection to the server. Retrying …'
	}
	if (store.paused) {
		return 'Your location hasn’t been sent for 30 seconds, so you can’t see the others right now.'
	}
	return null
})
</script>

<template>
	<!-- Der Container bleibt immer im DOM, damit Screenreader neue Meldungen vorlesen. -->
	<div
		class="live-status"
		role="status"
	>
		<p
			v-if="message"
			class="live-status__message"
			:class="{ 'is-offline': !store.online }"
		>
			<span
				class="live-status__dot"
				aria-hidden="true"
			/>
			{{ message }}
		</p>
	</div>
</template>

<style scoped>
.live-status {
	position: absolute;
	top: 16px;
	left: 16px;
	/* rechts Platz für die Zoom-Buttons (44 px + je 16 px Abstand) */
	right: 76px;
	z-index: 10;
	display: flex;
	justify-content: center;
	pointer-events: none;
}

.live-status__message {
	display: flex;
	align-items: flex-start;
	gap: 10px;
	max-width: 30rem;
	padding: 12px 16px;
	border: 1px solid var(--border);
	border-radius: var(--radius-control);
	background: var(--surface);
	color: var(--ink);
	font-size: 0.875rem;
	line-height: 1.43;
	font-weight: 500;
	box-shadow: 0 4px 16px rgb(11 17 20 / 0.12);
	pointer-events: auto;
}

.live-status__dot {
	flex: none;
	width: 8px;
	height: 8px;
	margin-top: 6px;
	border-radius: 999px;
	background: var(--hl);
}

.is-offline .live-status__dot {
	background: var(--muted);
}
</style>
