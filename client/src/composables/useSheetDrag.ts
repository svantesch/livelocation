import type { Ref } from 'vue'

import { prefersReducedMotion } from '@/map/motion'

/** Ab so viel Bewegung zählt es als Ziehen statt als Tippen. */
const DRAG_START_PX = 6
/** Weiter als das gezogen: Wisch, egal wie langsam. */
const SWIPE_DISTANCE_PX = 48
/** Kurzer, schneller Wisch: mindestens so weit und so schnell (px/ms). */
const FLICK_MIN_PX = 16
const FLICK_SPEED = 0.4
/** Kleiner wird das Sheet beim Ziehen nicht. */
const MIN_HEIGHT_PX = 56
const SPRING_BACK_MS = 150

export type SwipeDirection = 'up' | 'down'

interface Gesture {
	pointerId: number
	y: number
	time: number
	height: number
}

/**
 * Sheet am Griff nach unten ziehen (folgt dem Finger über die Höhe, die Karte wächst mit) bzw. nach oben wischen.
 * `onSwipe` gibt `true` zurück, wenn das Sheet danach verschwindet: Dann bleibt die gezogene Höhe stehen,
 * statt kurz auf die volle Höhe zurückzuspringen.
 */
export function useSheetDrag (
	sheet: Readonly<Ref<HTMLElement | null | undefined>>,
	onSwipe: (direction: SwipeDirection) => boolean | undefined,
): { onPointerDown: (event: PointerEvent) => void; wasDragged: () => boolean } {
	let gesture: Gesture | null = null
	let dragged = false

	function clearInline (element: HTMLElement): void {
		element.style.height = ''
		element.style.overflow = ''
		element.style.transition = ''
	}

	function onMove (event: PointerEvent): void {
		const element = sheet.value
		if (!gesture || event.pointerId !== gesture.pointerId || !element) {
			return
		}
		const dy = event.clientY - gesture.y
		if (Math.abs(dy) >= DRAG_START_PX) {
			dragged = true
		}
		if (dragged && dy > 0) {
			element.style.transition = 'none'
			element.style.overflow = 'hidden'
			element.style.height = `${String(Math.max(MIN_HEIGHT_PX, gesture.height - dy))}px`
		} else {
			clearInline(element)
		}
	}

	function direction (dy: number, speed: number): SwipeDirection | null {
		if (dy >= SWIPE_DISTANCE_PX || (dy >= FLICK_MIN_PX && speed > FLICK_SPEED)) {
			return 'down'
		}
		if (dy <= -SWIPE_DISTANCE_PX || (dy <= -FLICK_MIN_PX && speed < -FLICK_SPEED)) {
			return 'up'
		}
		return null
	}

	function onEnd (event: PointerEvent): void {
		const handle = event.currentTarget
		if (handle instanceof HTMLElement) {
			handle.removeEventListener('pointermove', onMove)
			handle.removeEventListener('pointerup', onEnd)
			handle.removeEventListener('pointercancel', onEnd)
		}
		const element = sheet.value
		const start = gesture
		gesture = null
		// Der click direkt nach dem Loslassen soll das Ziehen noch sehen, danach gilt es nicht mehr.
		setTimeout(() => {
			dragged = false
		}, 0)
		if (!start || !element) {
			return
		}
		const dy = event.clientY - start.y
		const speed = dy / Math.max(1, event.timeStamp - start.time)
		const swipe = event.type === 'pointercancel' ? null : direction(dy, speed)
		if (swipe) {
			if (onSwipe(swipe) !== true) {
				clearInline(element)
			}
			return
		}
		// Zu kurz gezogen: zurück auf die Ausgangshöhe
		if (element.style.height === '' || prefersReducedMotion()) {
			clearInline(element)
			return
		}
		element.style.transition = `height ${String(SPRING_BACK_MS)}ms ease-out`
		element.style.height = `${String(start.height)}px`
		setTimeout(() => { clearInline(element) }, SPRING_BACK_MS)
	}

	function onPointerDown (event: PointerEvent): void {
		const handle = event.currentTarget
		if (!event.isPrimary || event.button !== 0 || !(handle instanceof HTMLElement) || !sheet.value) {
			return
		}
		handle.setPointerCapture(event.pointerId)
		gesture = {
			pointerId: event.pointerId,
			y: event.clientY,
			time: event.timeStamp,
			height: sheet.value.getBoundingClientRect().height,
		}
		dragged = false
		handle.addEventListener('pointermove', onMove)
		handle.addEventListener('pointerup', onEnd)
		handle.addEventListener('pointercancel', onEnd)
	}

	return { onPointerDown, wasDragged: () => dragged }
}
