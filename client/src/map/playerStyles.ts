import type { FeatureLike } from 'ol/Feature'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import type { StyleFunction } from 'ol/style/Style'
import type { MapColors } from './tokens'

/** Art des Features im Player-Layer. */
export type PlayerFeatureKind = 'self' | 'other' | 'accuracy'

const LABEL_FONT = '600 14px "Space Grotesk", system-ui, sans-serif'
const SELF_LABEL_FONT = '700 14px "Space Grotesk", system-ui, sans-serif'
const LABEL_OFFSET_X = 20

interface MarkerProps {
	kind: PlayerFeatureKind
	name: string
	stale: boolean
	focused: boolean
}

/** Feature-Eigenschaften typsicher lesen (OpenLayers liefert sie untypisiert). */
function readProps(feature: FeatureLike): MarkerProps {
	const kind: unknown = feature.get('kind')
	const name: unknown = feature.get('name')
	return {
		kind: kind === 'self' || kind === 'accuracy' ? kind : 'other',
		name: typeof name === 'string' ? name : '',
		stale: feature.get('stale') === true,
		focused: feature.get('focused') === true,
	}
}

/** Punkt mit Rahmen; `size` ist der sichtbare Durchmesser inklusive Rahmen (Werte aus DESIGN.md). */
function dot(size: number, fill: string, stroke: string, strokeWidth: number): CircleStyle {
	return new CircleStyle({
		radius: (size - strokeWidth) / 2,
		fill: new Fill({ color: fill }),
		stroke: new Stroke({ color: stroke, width: strokeWidth }),
	})
}

function label(text: string, font: string, color: string, background: string, border: string): Text {
	return new Text({
		text,
		font,
		textAlign: 'left',
		offsetX: LABEL_OFFSET_X,
		fill: new Fill({ color }),
		backgroundFill: new Fill({ color: background }),
		backgroundStroke: new Stroke({ color: border, width: 1 }),
		padding: [2, 8, 2, 8],
	})
}

/** Style-Funktion für den Player-Layer; Styles werden pro Kombination zwischengespeichert. */
export function createPlayerStyle(colors: MapColors): StyleFunction {
	const cache = new Map<string, Style>()

	function build({ kind, name, stale, focused }: MarkerProps): Style {
		if (kind === 'accuracy') {
			return new Style({ stroke: new Stroke({ color: colors.accent, width: 2 }), zIndex: 0 })
		}
		if (focused) {
			const fill = kind === 'self' ? colors.accent : stale ? colors.surface : colors.hl
			return new Style({
				image: dot(22, fill, colors.ink, 3),
				text: label(kind === 'self' ? `${name} (Du)` : name, LABEL_FONT, colors.surface, colors.ink, colors.ink),
				zIndex: 4,
			})
		}
		if (kind === 'self') {
			return new Style({
				image: dot(22, colors.accent, colors.ink, 4),
				text: label(`${name} (Du)`, SELF_LABEL_FONT, colors.onAccent, colors.accent, colors.ink),
				zIndex: 3,
			})
		}
		if (stale) {
			return new Style({
				image: dot(16, colors.surface, colors.muted, 3),
				text: label(name, LABEL_FONT, colors.muted, colors.surface, colors.border),
				zIndex: 1,
			})
		}
		return new Style({
			image: dot(16, colors.hl, colors.surface, 3),
			text: label(name, LABEL_FONT, colors.ink, colors.surface, colors.border),
			zIndex: 2,
		})
	}

	return (feature) => {
		const props = readProps(feature)
		const key = `${props.kind}|${props.name}|${props.stale}|${props.focused}`
		let style = cache.get(key)
		if (!style) {
			style = build(props)
			cache.set(key, style)
		}
		return style
	}
}
