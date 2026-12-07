/** Farben der Karte. OpenLayers zeichnet auf ein Canvas und kann `var(--…)` nicht selbst auflösen. */
export interface MapColors {
	surface: string
	ink: string
	muted: string
	border: string
	accent: string
	onAccent: string
	hl: string
	onHl: string
}

/** Liest die aktuellen Werte der CSS-Tokens aus main.css (hell oder dunkel). */
export function readMapColors (): MapColors {
	const style = getComputedStyle(document.documentElement)
	const token = (name: string): string => style.getPropertyValue(`--${name}`).trim()
	return {
		surface: token('surface'),
		ink: token('ink'),
		muted: token('muted'),
		border: token('border'),
		accent: token('accent'),
		onAccent: token('on-accent'),
		hl: token('hl'),
		onHl: token('on-hl'),
	}
}

/** Meldet einen Wechsel zwischen hellem und dunklem Farbschema; gibt die Abmelde-Funktion zurück. */
export function onColorSchemeChange (callback: () => void): () => void {
	const query = window.matchMedia('(prefers-color-scheme: dark)')
	query.addEventListener('change', callback)
	return () => { query.removeEventListener('change', callback) }
}
