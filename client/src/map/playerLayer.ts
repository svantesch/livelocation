import Feature from 'ol/Feature'
import type Map from 'ol/Map'
import type { Coordinate } from 'ol/coordinate'
import Circle from 'ol/geom/Circle'
import Point from 'ol/geom/Point'
import VectorLayer from 'ol/layer/Vector'
import type { Pixel } from 'ol/pixel'
import { fromLonLat } from 'ol/proj'
import VectorSource from 'ol/source/Vector'
import type { Player, PositionInput } from '@shared/types'
import { prefersReducedMotion } from './motion'
import { createPlayerStyle } from './playerStyles'
import { readMapColors } from './tokens'

/** Feature-id des eigenen Markers; die eigene Spieler-id wird beim Klick eingesetzt. */
const SELF_ID = 'self'
const MIN_ANIMATION_MS = 100
const MAX_ANIMATION_MS = 1000
/** Weiter als das wird gesprungen statt animiert (in Web-Mercator-Metern, grob genug). */
const MAX_ANIMATED_DISTANCE = 1000
const HIT_TOLERANCE_PX = 12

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
	layer: VectorLayer
	/** `staleIds`: inaktive Spieler (aus dem playerStore), sie werden ausgegraut. */
	setPlayers(players: Player[], ownId: string | null, staleIds: ReadonlySet<string>): void
	setSelf(position: PositionInput | null, name: string | null): void
	setFocused(id: string | null): void
	playerIdAt(map: Map, pixel: Pixel): string | null
	/** Zielposition eines Markers (eigener Spieler über seine id), `null` ohne Marker. */
	coordinateOf(playerId: string): Coordinate | null
	refreshColors(): void
	dispose(): void
}

function toMap(position: { lat: number; lng: number }): Coordinate {
	return fromLonLat([position.lng, position.lat])
}

function lerp(from: Coordinate, to: Coordinate, t: number): Coordinate {
	return [from[0]! + (to[0]! - from[0]!) * t, from[1]! + (to[1]! - from[1]!) * t]
}

function distance(a: Coordinate, b: Coordinate): number {
	return Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)
}

/** Layer mit allen Spieler-Markern, inklusive Animation und Ausgrauen inaktiver Spieler. */
export function createPlayerLayer(): PlayerLayer {
	const source = new VectorSource()
	const layer = new VectorLayer({ source, style: createPlayerStyle(readMapColors()) })
	const tracks = new globalThis.Map<string, Track>()
	let accuracy: Feature<Circle> | null = null
	let ownId: string | null = null
	let focusedId: string | null = null
	let frame: number | null = null

	function drawnCoordinate(track: Track): Coordinate {
		return track.feature.getGeometry()?.getCoordinates() ?? track.to
	}

	function place(track: Track, coordinate: Coordinate): void {
		track.feature.getGeometry()?.setCoordinates(coordinate)
		if (track.feature.getId() === SELF_ID) {
			accuracy?.getGeometry()?.setCenter(coordinate)
		}
	}

	function animate(): void {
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
	function moveTo(track: Track, target: Coordinate): void {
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
	function createTrack(id: string, coordinate: Coordinate, props: Record<string, unknown>): Track {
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

	function removeTrack(id: string): void {
		const track = tracks.get(id)
		if (track) {
			source.removeFeature(track.feature)
			tracks.delete(id)
		}
	}

	function isFocused(featureId: string): boolean {
		return focusedId !== null && (featureId === focusedId || (featureId === SELF_ID && focusedId === ownId))
	}

	function setPlayers(players: Player[], nextOwnId: string | null, staleIds: ReadonlySet<string>): void {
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
		for (const id of [...tracks.keys()]) {
			if (id !== SELF_ID && !seen.has(id)) {
				removeTrack(id)
			}
		}
	}

	function setSelf(position: PositionInput | null, name: string | null): void {
		if (position === null) {
			removeTrack(SELF_ID)
			if (accuracy) {
				source.removeFeature(accuracy)
				accuracy = null
			}
			return
		}
		const target = toMap(position)
		const track = tracks.get(SELF_ID)
		if (track) {
			moveTo(track, target)
			track.feature.set('name', name ?? '')
		} else {
			createTrack(SELF_ID, target, { kind: 'self', name: name ?? '' })
		}

		// Genauigkeitskreis: Web Mercator dehnt Entfernungen um 1 / cos(Breite)
		const accuracyMeters = position.accuracy ?? null
		if (accuracyMeters === null) {
			if (accuracy) {
				source.removeFeature(accuracy)
				accuracy = null
			}
			return
		}
		const radius = accuracyMeters / Math.cos((position.lat * Math.PI) / 180)
		const center = drawnCoordinate(tracks.get(SELF_ID)!)
		if (accuracy) {
			accuracy.getGeometry()?.setRadius(radius)
		} else {
			accuracy = new Feature<Circle>({ geometry: new Circle(center, radius), kind: 'accuracy' })
			source.addFeature(accuracy)
		}
	}

	function setFocused(id: string | null): void {
		focusedId = id
		for (const [featureId, track] of tracks) {
			track.feature.set('focused', isFocused(featureId))
		}
	}

	function playerIdAt(map: Map, pixel: Pixel): string | null {
		const hit = map.forEachFeatureAtPixel(
			pixel,
			(feature) => {
				const id = feature.getId()
				if (typeof id !== 'string') {
					return undefined // Genauigkeitskreis hat keine id und ist nicht klickbar
				}
				return id === SELF_ID ? ownId ?? undefined : id
			},
			{ layerFilter: (candidate) => candidate === layer, hitTolerance: HIT_TOLERANCE_PX },
		)
		return hit ?? null
	}

	function coordinateOf(playerId: string): Coordinate | null {
		const track = tracks.get(playerId === ownId ? SELF_ID : playerId)
		return track ? [...track.to] : null
	}

	function refreshColors(): void {
		layer.setStyle(createPlayerStyle(readMapColors()))
	}

	function dispose(): void {
		if (frame !== null) {
			cancelAnimationFrame(frame)
			frame = null
		}
	}

	return { layer, setPlayers, setSelf, setFocused, playerIdAt, coordinateOf, refreshColors, dispose }
}
