import type { FeatureLike } from 'ol/Feature'
import type { DeclutterMode, StyleFunction } from 'ol/style/Style'

import Feature from 'ol/Feature'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'

import type { MapColors } from './tokens'

/** Art eines Spieler-Markers. */
export type PlayerFeatureKind = 'self' | 'other'

const LABEL_FONT = '600 14px "Space Grotesk", system-ui, sans-serif'
const SELF_LABEL_FONT = '700 14px "Space Grotesk", system-ui, sans-serif'
const CLUSTER_FONT = '700 14px "Space Grotesk", system-ui, sans-serif'
const LABEL_OFFSET_X = 20

interface MarkerProps {
	kind: PlayerFeatureKind
	name: string
	stale: boolean
	focused: boolean
}

/** Feature-Eigenschaften typsicher lesen (OpenLayers liefert sie untypisiert). */
function readProps (feature: FeatureLike): MarkerProps {
	const name: unknown = feature.get('name')
	return {
		kind: feature.get('kind') === 'self' ? 'self' : 'other',
		name: typeof name === 'string' ? name : '',
		stale: feature.get('stale') === true,
		focused: feature.get('focused') === true,
	}
}

/** Die Spieler-Marker eines Cluster-Features (OpenLayers legt sie untypisiert unter `features` ab). */
export function clusterMembers (feature: FeatureLike): Feature[] {
	const members: unknown = feature.get('features')
	return Array.isArray(members) ? members.filter((member): member is Feature => member instanceof Feature) : []
}

/**
 * Punkt mit Rahmen; `size` ist der sichtbare Durchmesser inklusive Rahmen (Werte aus DESIGN.md).
 * Punkte bleiben beim Entzerren immer stehen, nur Namen werden ausgeblendet.
 */
function dot (size: number, fill: string, stroke: string, strokeWidth: number): CircleStyle {
	return new CircleStyle({
		radius: (size - strokeWidth) / 2,
		fill: new Fill({ color: fill }),
		stroke: new Stroke({ color: stroke, width: strokeWidth }),
		declutterMode: 'none',
	})
}

function label (
	text: string,
	font: string,
	color: string,
	background: string,
	border: string,
	declutterMode: DeclutterMode = 'declutter',
): Text {
	return new Text({
		declutterMode,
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

export interface PlayerStyles {
	/** Cluster-Layer: ein Mitglied als normaler Marker, ab zwei als Kreis mit Anzahl. */
	cluster: StyleFunction
	/** Fokus-Layer: nur der ausgewählte Spieler, alle anderen ohne Stil. */
	focused: StyleFunction
	accuracy: Style
}

/** Styles für den Player-Layer; pro Kombination zwischengespeichert. */
export function createPlayerStyles (colors: MapColors): PlayerStyles {
	const cache = new Map<string, Style>()

	function cached (key: string, build: () => Style): Style {
		let style = cache.get(key)
		if (!style) {
			style = build()
			cache.set(key, style)
		}
		return style
	}

	function buildMarker ({ kind, name, stale, focused }: MarkerProps): Style {
		if (focused) {
			const fill = kind === 'self' ? colors.accent : stale ? colors.surface : colors.hl
			return new Style({
				image: dot(22, fill, colors.ink, 3),
				text: label(kind === 'self' ? `${name} (You)` : name, LABEL_FONT, colors.surface, colors.ink, colors.ink),
				zIndex: 4,
			})
		}
		if (kind === 'self') {
			return new Style({
				image: dot(22, colors.accent, colors.ink, 4),
				// Der eigene Name wird nie ausgeblendet, die anderen weichen ihm aus.
				text: label(`${name} (You)`, SELF_LABEL_FONT, colors.onAccent, colors.accent, colors.ink, 'obstacle'),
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

	function marker (feature: FeatureLike): Style {
		const props = readProps(feature)
		return cached([props.kind, props.name, props.stale, props.focused].join('|'), () => buildMarker(props))
	}

	/** Kreis `36 + 4 × min(n, 5)` px mit Anzahl; Rahmen `--accent`, wenn man selbst darin steckt. */
	function buildCluster (count: number, withSelf: boolean): Style {
		return new Style({
			image: dot(36 + 4 * Math.min(count, 5), colors.ink, withSelf ? colors.accent : colors.surface, 3),
			text: new Text({
				text: String(count),
				font: CLUSTER_FONT,
				fill: new Fill({ color: colors.surface }),
				declutterMode: 'none',
			}),
			zIndex: 5,
		})
	}

	return {
		cluster: (feature) => {
			const members = clusterMembers(feature)
			const [first] = members
			if (!first) {
				return undefined
			}
			if (members.length === 1) {
				return marker(first)
			}
			const withSelf = members.some((member) => member.get('kind') === 'self')
			return cached(['cluster', members.length, withSelf].join('|'), () => buildCluster(members.length, withSelf))
		},
		focused: (feature) => (feature.get('focused') === true ? marker(feature) : undefined),
		accuracy: new Style({ stroke: new Stroke({ color: colors.accent, width: 2 }) }),
	}
}
