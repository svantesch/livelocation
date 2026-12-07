import type { Ref } from 'vue'

import { onMounted, watchEffect } from 'vue'

const APP_NAME = 'Live Location'

/** Beim ersten Seitenaufbau liest der Screenreader die Seite ohnehin vor, dort keinen Fokus setzen. */
let firstPage = true

/** Eigener Seitentitel pro Ansicht (WCAG 2.4.2), z. B. „Karte · Live Location“. */
export function usePageTitle (title: () => string): void {
	watchEffect(() => {
		document.title = `${title()} · ${APP_NAME}`
	})
}

/**
 * Seitentitel setzen und nach einem Seitenwechsel die Überschrift fokussieren, damit der Screenreader
 * die neue Seite ansagt (sonst bliebe der Fokus auf `body` hängen). Die Überschrift braucht `tabindex="-1"`.
 * Hat schon etwas anderes den Fokus (z. B. das per Direktlink geöffnete Detail), bleibt er dort.
 */
export function usePageHeading (heading: Readonly<Ref<HTMLElement | null>>, title: () => string): void {
	usePageTitle(title)
	onMounted(() => {
		if (firstPage) {
			firstPage = false
			return
		}
		const active = document.activeElement
		if (active === null || active === document.body) {
			heading.value?.focus()
		}
	})
}
