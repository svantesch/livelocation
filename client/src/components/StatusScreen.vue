<script setup lang="ts">
import { useTemplateRef } from 'vue'

import { usePageHeading } from '@/composables/usePageHeading'

/** Gemeinsamer Aufbau der Hinweis-Screens: farbiger Hero mit Titel, darunter der Inhalt. */
const props = defineProps<{
	title: string
	tone: 'accent' | 'hl' | 'raised'
}>()

const heading = useTemplateRef<HTMLElement>('heading')
usePageHeading(heading, () => props.title)
</script>

<template>
	<main class="screen">
		<header
			class="hero"
			:class="`hero--${tone}`"
		>
			<div class="hero__inner">
				<h1
					ref="heading"
					class="hero__title"
					tabindex="-1"
				>
					{{ title }}
				</h1>
				<p class="hero__lead">
					<slot name="lead" />
				</p>
			</div>
		</header>
		<div class="content">
			<slot />
		</div>
	</main>
</template>

<style scoped>
.screen {
	min-height: 100dvh;
	display: flex;
	flex-direction: column;
}

.hero {
	min-height: 300px;
	display: flex;
	align-items: flex-end;
	padding: 24px 16px 32px;
}

.hero--accent {
	background: var(--accent);
	color: var(--on-accent);
}

.hero--hl {
	background: var(--hl);
	color: var(--on-hl);
}

.hero--raised {
	background: var(--raised);
	color: var(--ink);
	border-bottom: 1px solid var(--border);
}

.hero__inner,
.content {
	width: 100%;
	max-width: 40rem;
	margin-inline: auto;
}

.hero__title {
	font-size: clamp(2.25rem, 1.5rem + 3.5vw, 3.5rem);
	line-height: 1.07;
	font-weight: 700;
	letter-spacing: -0.02em;
	text-wrap: balance;
}

/* Fokus nur per Skript nach dem Seitenwechsel, damit der Screenreader den Titel ansagt; nicht bedienbar. */
.hero__title:focus {
	outline: none;
}

.hero__lead {
	margin-top: 16px;
	max-width: 34rem;
	font-size: 1rem;
	line-height: 1.5;
	text-wrap: pretty;
}

.content {
	/* gleiche Textkante wie im Hero: Breite plus eigenes Seiten-Padding */
	max-width: calc(40rem + 32px);
	padding: 32px 16px 48px;
	display: flex;
	flex-direction: column;
	gap: 24px;
}

@media (min-width: 900px) {
	.hero {
		padding-inline: 24px;
	}

	.content {
		max-width: calc(40rem + 48px);
		padding-inline: 24px;
	}
}
</style>
