import type { Attachment } from 'svelte/attachments'

// How far a press travels before it is a drag rather than a tap.
const DRAG_THRESHOLD = 8

export type HandDrag = {
    // Whether a press on the card may drag it, asked as it is pressed.
    may: () => boolean
    // The drag has begun, the pointer `DRAG_THRESHOLD` from where it was pressed.
    start: () => void
    // The pointer's travel from where it was pressed, on screen.
    move: (dx: number, dy: number) => void
    // Let go of after a drag, or lost to the browser (`cancelled`).
    end: (cancelled: boolean) => void
}

// After a drag, the click the browser may send as it is let go, wherever it lands and however
// late, is no tap: it is swallowed, until the next press or key. Kept apart from the card dragged,
// which may be gone by then, played, leaving the card that was under it to take the click.
let swallowing = false
let listening = false
function swallowClick() {
    swallowing = true
    if (listening) return
    listening = true
    const stop = () => (swallowing = false)
    window.addEventListener(
        'click',
        (event) => {
            if (!swallowing) return
            swallowing = false
            event.stopPropagation()
            event.preventDefault()
        },
        true
    )
    window.addEventListener('pointerdown', stop, true)
    window.addEventListener('keydown', stop, true)
}

// A press anywhere on the hand, on a card or between them, draggable or not, selects no text as
// the mouse sweeps on over the page, until it is let go: the hand itself is unselectable, but a
// browser starts a selection from the text the pointer reaches.
export const noTextSelection: Attachment<HTMLElement> = (element) => {
    const down = (event: PointerEvent) => {
        if (event.button === 0 && event.isPrimary) holdSelection()
    }
    element.addEventListener('pointerdown', down)
    return () => element.removeEventListener('pointerdown', down)
}
function noSelecting(event: Event) {
    event.preventDefault()
}
function holdSelection() {
    const done = () => {
        window.removeEventListener('selectstart', noSelecting, true)
        window.removeEventListener('pointerup', done, true)
        window.removeEventListener('pointercancel', done, true)
    }
    window.addEventListener('selectstart', noSelecting, true)
    window.addEventListener('pointerup', done, true)
    window.addEventListener('pointercancel', done, true)
}

// Drags a card of the hand with the pointer. A press that never travels past the threshold stays
// a tap, its click untouched; after a drag the click that follows is swallowed, so the card is
// not also tapped. The pointer is followed over the whole window from the press, as a mouse soon
// leaves the strip of the card it pressed for the card over it, and captured once the drag
// begins, so the card keeps it wherever it goes.
export function handDrag(drag: HandDrag): Attachment<HTMLElement> {
    return (element) => {
        let pressed: { x: number; y: number; pointerId: number } | undefined
        let dragging = false

        function down(event: PointerEvent) {
            if (event.button !== 0 || !event.isPrimary || !drag.may()) return
            pressed = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', up)
            window.addEventListener('pointercancel', cancel)
        }

        function release(): boolean {
            const dragged = dragging
            pressed = undefined
            dragging = false
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', up)
            window.removeEventListener('pointercancel', cancel)
            return dragged
        }

        function move(event: PointerEvent) {
            if (!pressed || event.pointerId !== pressed.pointerId) return
            const dx = event.clientX - pressed.x
            const dy = event.clientY - pressed.y
            if (!dragging) {
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
                dragging = true
                if (element.isConnected) element.setPointerCapture(event.pointerId)
                drag.start()
            }
            drag.move(dx, dy)
        }

        function up(event: PointerEvent) {
            if (!pressed || event.pointerId !== pressed.pointerId) return
            if (!release()) return
            swallowClick()
            drag.end(false)
        }

        function cancel(event: PointerEvent) {
            if (!pressed || event.pointerId !== pressed.pointerId) return
            if (release()) drag.end(true)
        }

        element.addEventListener('pointerdown', down)
        return () => {
            element.removeEventListener('pointerdown', down)
            if (release()) drag.end(true)
        }
    }
}
