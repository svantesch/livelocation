<script setup lang="ts">
import StatusScreen from '@/components/StatusScreen.vue'
import { useLocationPermissionStore } from '@/stores/locationPermissionStore'

const permission = useLocationPermissionStore()

// Zurücksetzen genügt: Der watch in App.vue leitet zur Karte, dort startet die Ortung neu.
function retry(): void {
	permission.setUnavailable(false)
}
</script>

<template>
	<StatusScreen title="Standort nicht verfügbar" tone="raised">
		<template #lead>
			Die Freigabe ist erteilt, aber dein Gerät konnte keinen Standort ermitteln.
		</template>

		<section aria-labelledby="checks-title">
			<h2 id="checks-title" class="section-label">Das hilft meistens</h2>
			<ul class="checks">
				<li>Ortungsdienste in den Geräteeinstellungen einschalten.</li>
				<li>Nach draußen oder ans Fenster gehen, damit das GPS Empfang hat.</li>
				<li>WLAN eingeschaltet lassen, das verbessert die Ortung in Gebäuden.</li>
			</ul>
		</section>

		<button class="button-primary" type="button" @click="retry">Erneut versuchen</button>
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
