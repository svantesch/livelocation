import { Fill, Stroke, Style } from 'ol/style'

// Farben aus dem Design (Light Mode)
const BORDER = '#5f858f'
const HL = '#9e5d9a'

// Normale Grenze: gestrichelt, dezent
export const baseStyle = new Style({
	stroke: new Stroke({ color: BORDER, width: 1.5, lineDash: [6, 4] }),
	fill: new Fill({ color: 'rgba(0, 0, 0, 0)' }), // unsichtbar, aber klickbar
})

// Hervorgehobener Bereich (z. B. der der ausgewählten Person)
export const highlightStyle = new Style({
	stroke: new Stroke({ color: HL, width: 2.5 }),
	fill: new Fill({ color: 'rgba(158, 93, 154, 0.08)' }),
})
