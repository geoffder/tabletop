import { visualClientRect } from '@tabletop/frontend-components'
import { CELL, type BoardView } from '$lib/board/view.js'
import { DIMENSIONS } from '$lib/board/dimensions.js'
import tile from '$lib/images/table/walnut.webp'

// The walnut table the board stands on: a seamless tile of planks, 8 by 5.2 squares
// (scripts/render-table.py), lying flat and so foreshortened by the view's tilt.
const TILE = { width: 8 * CELL, height: 5.2 * CELL }
const SHADE = 12

const PROPERTIES = [
    'background-color',
    'background-image',
    'background-position',
    'background-size',
    'background-repeat',
    'background-attachment'
]

// Lays the table under the board, its middle under the board's middle and at the board's scale,
// following every zoom and pan, darkening away from the board. The table is the background of
// the columns' scroller, so sliding over to the player cards carries it along with the board: a
// layer of its own under the board would cost WebKit a repaint of it with every frame of a move.
// Full screen lifts the board into a modal dialog over the page, so there the table is the
// background of the dialog's backdrop (GameTable.svelte), laid the same way.
//
// One attachment for the board's whole life: it reads the view only as it lays the table, so a
// new view never tears the table down and leaves the table's colour bare for a frame. It lays
// the table again before the next paint whenever the board changes its view box or moves.
export function layTable(get: () => BoardView) {
    return (svg: SVGSVGElement) => {
        const scroller = svg.closest<HTMLElement>('.table-scroller')
        if (!scroller) return
        const dialog = svg.closest('dialog')
        let pending = false
        let frameId = 0
        const shown = new Map<HTMLElement, string>()
        const update = () => {
            pending = false
            frameId = 0
            const view = get()
            const frame = view.frame
            const full = dialog?.matches(':modal') ?? false
            const target = full
                ? dialog?.querySelector<HTMLElement>('.fullscreen-backdrop')
                : scroller
            // The backdrop mounts just after the dialog turns modal.
            if (!target) {
                frameId ||= requestAnimationFrame(update)
                return
            }
            // The board sits inside the wrapper's CSS zoom, which old WebKit leaves out of its rect.
            const rect = visualClientRect(svg)
            if (!rect.width) return
            const box = target.getBoundingClientRect()
            const k = rect.width / frame.width
            // The middle of the table under the board, in the target's content.
            const x = rect.left + (view.middle.x - frame.x) * k - box.left + target.scrollLeft
            const middle = view.middle
            const y =
                rect.top +
                (middle.y + view.lift(DIMENSIONS.depth) - frame.y) * k -
                box.top +
                target.scrollTop
            const width = TILE.width * k
            const height = TILE.height * view.tilt * k
            // The shade deepens from the board's edge out to SHADE squares from its middle.
            const reach = SHADE * CELL * k
            const light = `radial-gradient(ellipse ${reach}px ${reach * view.tilt}px at ${x}px ${y}px, var(--fendo-light-0) 0%, var(--fendo-light-0) 45%, var(--fendo-light-1) 70%, var(--fendo-light-2) 100%)`
            const key = `${x} ${y} ${width} ${height}`
            for (const old of shown.keys()) if (!old.isConnected) shown.delete(old)
            if (shown.get(target) === key) return
            shown.set(target, key)
            target.style.backgroundColor = 'var(--fendo-table-deep)'
            target.style.backgroundImage = `${light}, url(${tile})`
            target.style.backgroundPosition = `0 0, ${x - width / 2}px ${y - height / 2}px`
            target.style.backgroundSize = `auto, ${width}px ${height}px`
            target.style.backgroundRepeat = 'no-repeat, repeat'
            target.style.backgroundAttachment = full ? 'scroll' : 'local'
        }
        const schedule = () => {
            if (pending) return
            pending = true
            queueMicrotask(update)
        }
        const resized = new ResizeObserver(schedule)
        resized.observe(svg)
        resized.observe(scroller)
        // Zoom and pan move the board by its ancestors' transforms; full screen changes the
        // dialog's role; a new view or frame changes the board's view box.
        const moved = new MutationObserver(schedule)
        moved.observe(svg, { attributes: true, attributeFilter: ['viewBox'] })
        for (let el = svg.parentElement; el && el !== scroller; el = el.parentElement) {
            moved.observe(el, { attributes: true, attributeFilter: ['style', 'role'] })
        }
        addEventListener('resize', schedule)
        // A column scrolling inside the scroller carries the board with it. Scroll events don't
        // bubble, but the scroller catches its descendants' as they pass on their way down.
        scroller.addEventListener('scroll', schedule, { capture: true, passive: true })
        schedule()
        return () => {
            resized.disconnect()
            moved.disconnect()
            removeEventListener('resize', schedule)
            scroller.removeEventListener('scroll', schedule, { capture: true })
            if (frameId) cancelAnimationFrame(frameId)
            for (const target of shown.keys()) {
                for (const property of PROPERTIES) target.style.removeProperty(property)
            }
        }
    }
}
