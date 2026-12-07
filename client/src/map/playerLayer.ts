import type { Player, PositionInput } from '@shared/types'
import type { Coordinate } from 'ol/coordinate'
import type Map from 'ol/Map'
import type { Pixel } from 'ol/pixel'

import Feature from 'ol/Feature'
import Circle from 'ol/geom/Circle'
import Point from 'ol/geom/Point'
import LayerGroup from 'ol/layer/Group'
import VectorLayer from 'ol/layer/Vector'
import { fromLonLat } from 'ol/proj'
import Cluster from 'ol/source/Cluster'
import VectorSource from 'ol/source/Vector'

import { prefersReducedMotion } from './motion'
import { clusterMembers, createPlayerStyles } from './playerStyles'
import { readMapColors } from './tokens'

/** Feature-id des eigenen Markers; die eigene Spieler-id wird beim Klick eingesetzt. */
const SELF_ID = 'self'
const MIN_ANIMATION_MS = 100
const MAX_ANIMATION_MS = 1000
/** Weiter als das wird gesprungen statt animiert (in Web-Mercator-Metern, grob genug). */
const MAX_ANIMATED_DISTANCE = 1000
const HIT_TOLERANCE_PX = 12
/** Marker, deren Punkte näher als das beieinander liegen, werden zu einer Zahl zusammengefasst. */
const CLUSTER_DISTANCE_PX = 40

/** Was unter dem Mauszeiger liegt: ein einzelner Spieler oder ein Cluster mit den Positionen seiner Mitglieder. */
export type MarkerHit = { kind: 'player'; id: string } | { kind: 'cluster'; coordinates: Coordinate[] }

interface Track {
	feature: Feature<Point>
	from: Coordinate
	to: Coordinate
	start: number
	duration: number
	/** Browser-Zeit des letzten Updates, bestimmt die nächste Animationsdauer. */
	lastUpdate: number
	/** Letzter Server-Zeitstempel; nur ein neuer startet eine Animation. */
	lastTimestamp: number | null
}

export interface PlayerLayer {
	/** Genauigkeitskreis, Cluster und der ausgewählte Spieler (in dieser Reihenfolge übereinander). */
	layer: LayerGroup
	/** `staleIds`: inaktive Spieler (aus dem playerStore), sie werden ausgegraut. */
	setPlayers(players: Player[], ownId: string | null, staleIds: ReadonlySet<string>): void
	setSelf(position: PositionInput | null, name: string | null): void
	setFocused(id: string | null): void
	markerAt(map: Map, pixel: Pixel): MarkerHit | null
	/** Zielposition eines Markers (eigener Spieler über seine id), `null` ohne Marker. */
	coordinateOf(playerId: string): Coordinate | null
	refreshColors(): void
	dispose(): void
}

function toMap (position: { lat: number; lng: number }): Coordinate {
	return fromLonLat([position.lng, position.lat])
}

function lerp ([fromX = 0, fromY = 0]: Coordinate, [toX = 0, toY = 0]: Coordinate, t: number): Coordinate {
	return [fromX + (toX - fromX) * t, fromY + (toY - fromY) * t]
}

function distance ([ax = 0, ay = 0]: Coordinate, [bx = 0, by = 0]: Coordinate): number {
	return Math.hypot(bx - ax, by - ay)
}

/** Layer mit allen Spieler-Markern, inklusive Animation, Ausgrauen inaktiver Spieler und Clustern. */
export function createPlayerLayer (): PlayerLayer {
	const styles = createPlayerStyles(readMapColors())
	/** Alle Spieler-Marker inklusive des eigenen; die Animation bewegt deren Geometrien. */
	const source = new VectorSource<Feature<Point>>()
	const accuracySource = new VectorSource<Feature<Circle>>()
	// Die Cluster-Source rechnet bei jeder Änderung von `source` neu, also auch während der Animation.
	// Der ausgewählte Spieler bleibt draußen und erscheint einzeln im Fokus-Layer.
	const clusters = new Cluster<Feature<Point>>({
		source,
		distance: CLUSTER_DISTANCE_PX,
		geometryFunction: (feature) => (feature.get('focused') === true ? null : (feature.getGeometry() ?? null)),
	})
	const accuracyLayer = new VectorLayer({ source: accuracySource, style: styles.accuracy })
	// declutter: Namen, die sich überlagern würden, werden ausgeblendet (Punkte und Zahlen bleiben).
	const clusterLayer = new VectorLayer({ source: clusters, style: styles.cluster, declutter: true })
	const focusLayer = new VectorLayer({ source, style: styles.focused })
	const layer = new LayerGroup({ layers: [accuracyLayer, clusterLayer, focusLayer] })
	const tracks = new globalThis.Map<string, Track>()
	let accuracy: Feature<Circle> | null = null
	let ownId: string | null = null
	let focusedId: string | null = null
	let frame: number | null = null

	function drawnCoordinate (track: Track): Coordinate {
		return track.feature.getGeometry()?.getCoordinates() ?? track.to
	}

	function place (track: Track, coordinate: Coordinate): void {
		track.feature.getGeometry()?.setCoordinates(coordinate)
		if (track.feature.getId() === SELF_ID) {
			accuracy?.getGeometry()?.setCenter(coordinate)
		}
	}

	function animate (): void {
		const now = performance.now()
		let moving = false
		for (const track of tracks.values()) {
			const t = Math.min((now - track.start) / track.duration, 1)
			if (t < 1) {
				moving = true
			}
			place(track, lerp(track.from, track.to, t))
		}
		frame = moving ? requestAnimationFrame(animate) : null
	}

	/** Neues Ziel: von der gerade gezeichneten Stelle aus, Dauer = Zeit seit dem letzten Update. */
	function moveTo (track: Track, target: Coordinate): void {
		const now = performance.now()
		const current = drawnCoordinate(track)
		const duration = Math.min(Math.max(now - track.lastUpdate, MIN_ANIMATION_MS), MAX_ANIMATION_MS)
		track.lastUpdate = now
		track.from = current
		track.to = target
		track.start = now
		track.duration = duration
		if (prefersReducedMotion() || distance(current, target) > MAX_ANIMATED_DISTANCE) {
			track.from = target
			place(track, target)
			return
		}
		if (frame === null) {
			frame = requestAnimationFrame(animate)
		}
	}

	/** Track anlegen; das erste Update erscheint ohne Animation. */
	function createTrack (id: string, coordinate: Coordinate, props: Record<string, unknown>): Track {
		const feature = new Feature<Point>({ geometry: new Point(coordinate), ...props })
		feature.setId(id)
		feature.set('focused', isFocused(id))
		source.addFeature(feature)
		const now = performance.now()
		const track: Track = {
			feature,
			from: coordinate,
			to: coordinate,
			start: now,
			duration: 0,
			lastUpdate: now,
			lastTimestamp: null,
		}
		tracks.set(id, track)
		return track
	}

	function removeTrack (id: string): void {
		const track = tracks.get(id)
		if (track) {
			source.removeFeature(track.feature)
			tracks.delete(id)
		}
	}

	function isFocused (featureId: string): boolean {
		return focusedId !== null && (featureId === focusedId || (featureId === SELF_ID && focusedId === ownId))
	}

	function setPlayers (players: Player[], nextOwnId: string | null, staleIds: ReadonlySet<string>): void {
		ownId = nextOwnId
		const seen = new Set<string>()
		for (const player of players) {
			if (player.position === null || player.id === ownId) {
				continue
			}
			seen.add(player.id)
			const target = toMap(player.position)
			let track = tracks.get(player.id)
			if (!track) {
				track = createTrack(player.id, target, { kind: 'other', name: player.name })
			} else if (player.position.timestamp !== track.lastTimestamp) {
				moveTo(track, target)
			}
			track.lastTimestamp = player.position.timestamp
			track.feature.set('name', player.name)
			track.feature.set('stale', staleIds.has(player.id))
		}
		// Löschen während der Iteration ist bei einer Map erlaubt, eine Kopie der Schlüssel ist nicht nötig.
		for (const id of tracks.keys()) {
			if (id !== SELF_ID && !seen.has(id)) {
				removeTrack(id)
			}
		}
	}

	function setSelf (position: PositionInput | null, name: string | null): void {
		if (position === null) {
			removeTrack(SELF_ID)
			if (accuracy) {
				accuracySource.removeFeature(accuracy)
				accuracy = null
			}
			return
		}
		const target = toMap(position)
		let track = tracks.get(SELF_ID)
		if (track) {
			moveTo(track, target)
			track.feature.set('name', name ?? '')
		} else {
			track = createTrack(SELF_ID, target, { kind: 'self', name: name ?? '' })
		}

		// Genauigkeitskreis: Web Mercator dehnt Entfernungen um 1 / cos(Breite)
		const accuracyMeters = position.accuracy ?? null
		if (accuracyMeters === null) {
			if (accuracy) {
				accuracySource.removeFeature(accuracy)
				accuracy = null
			}
			return
		}
		const radius = accuracyMeters / Math.cos((position.lat * Math.PI) / 180)
		const center = drawnCoordinate(track)
		if (accuracy) {
			accuracy.getGeometry()?.setRadius(radius)
		} else {
			accuracy = new Feature<Circle>({ geometry: new Circle(center, radius) })
			accuracySource.addFeature(accuracy)
		}
	}

	function setFocused (id: string | null): void {
		focusedId = id
		for (const [featureId, track] of tracks) {
			track.feature.set('focused', isFocused(featureId))
		}
	}

	/** Spieler-id eines Markers; der eigene Marker hat die feste Feature-id `self`. */
	function playerIdOf (feature: Feature): string | null {
		const id = feature.getId()
		if (typeof id !== 'string') {
			return null
		}
		return id === SELF_ID ? ownId : id
	}

	function markerAt (map: Map, pixel: Pixel): MarkerHit | null {
		const hit = map.forEachFeatureAtPixel(
			pixel,
			(feature, hitLayer): MarkerHit | undefined => {
				// Fokus-Layer: der Spieler selbst; Cluster-Layer: ein Cluster-Feature mit seinen Mitgliedern
				const members = hitLayer === focusLayer && feature instanceof Feature ? [feature] : clusterMembers(feature)
				const [first] = members
				if (!first) {
					return undefined
				}
				if (members.length === 1) {
					const id = playerIdOf(first)
					return id === null ? undefined : { kind: 'player', id }
				}
				const coordinates = members.flatMap((member) => {
					const geometry = member.getGeometry()
					return geometry instanceof Point ? [geometry.getCoordinates()] : []
				})
				return { kind: 'cluster', coordinates }
			},
			{
				layerFilter: (candidate) => candidate === clusterLayer || candidate === focusLayer,
				hitTolerance: HIT_TOLERANCE_PX,
			},
		)
		return hit ?? null
	}

	function coordinateOf (playerId: string): Coordinate | null {
		const track = tracks.get(playerId === ownId ? SELF_ID : playerId)
		return track ? [...track.to] : null
	}

	function refreshColors (): void {
		const next = createPlayerStyles(readMapColors())
		accuracyLayer.setStyle(next.accuracy)
		clusterLayer.setStyle(next.cluster)
		focusLayer.setStyle(next.focused)
	}

	function dispose (): void {
		if (frame !== null) {
			cancelAnimationFrame(frame)
			frame = null
		}
	}

	return { layer, setPlayers, setSelf, setFocused, markerAt, coordinateOf, refreshColors, dispose }
}
