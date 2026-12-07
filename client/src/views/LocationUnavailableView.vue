<script setup lang="ts">
import StatusScreen from '@/components/StatusScreen.vue'
import { useLocationPermissionStore } from '@/stores/locationPermissionStore'

const permission = useLocationPermissionStore()

// Zurücksetzen genügt: Der watch in App.vue leitet zur Karte, dort startet die Ortung neu.
function retry (): void {
	permission.setUnavailable(false)
}
</script>

<template>
	<StatusScreen
		title="Location unavailable"
		tone="raised"
	>
		<template #lead>
			Permission is granted, but your device couldn’t determine a location.
		</template>

		<section aria-labelledby="checks-title">
			<h2
				id="checks-title"
				class="section-label"
			>
				What usually helps
			</h2>
			<ul class="checks">
				<li>Turn on location services in your device settings.</li>
				<li>Go outside or near a window so GPS gets a signal.</li>
				<li>Keep Wi-Fi on, it improves location indoors.</li>
			</ul>
		</section>

		<button
			class="button-primary"
			type="button"
			@click="retry"
		>
			Try again
		</button>
	</StatusScreen>
</template>

<style scoped>
.checks {
	margin: 12px 0 0;
	padding-left: 1.25rem;
	display: flex;
	flex-direction: column;
	gap: 8px;
}
</style>
