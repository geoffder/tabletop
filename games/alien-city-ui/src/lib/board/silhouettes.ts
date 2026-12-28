import type { Point } from '@tabletop/common'
import { CAP_SEAT, DOME_HEIGHT, DOME_RADIUS, pyramidSolid, PyramidSize } from './geometry.js'
import { hull } from './hull.js'
import type { BoardView } from './view.js'

// Outlines on screen about a lot's middle, for the areas that take taps and the marks drawn round
// pieces.

export function towerOutline(view: BoardView, capped: boolean): Point[] {
    const tower = pyramidSolid(PyramidSize.Large, 0)
    const points = [...tower.base, tower.apex]
    if (capped) {
        const cap = pyramidSolid(PyramidSize.Small, CAP_SEAT)
        points.push(...cap.base, cap.apex)
    }
    return hull(points.map((point) => view.local(point)))
}

// Where a cap would sit over a tower's tip.
export function capOutline(view: BoardView): Point[] {
    const cap = pyramidSolid(PyramidSize.Small, CAP_SEAT)
    return hull([...cap.base, cap.apex].map((point) => view.local(point)))
}

// How high a structure's top stands, in lots.
export function towerTop(capped: boolean): number {
    const solid = capped
        ? pyramidSolid(PyramidSize.Small, CAP_SEAT)
        : pyramidSolid(PyramidSize.Large, 0)
    return solid.apex[2]
}

export function domeOutline(view: BoardView): Point[] {
    const points: Point[] = []
    for (let k = 0; k < 48; k++) {
        const angle = (k / 48) * 2 * Math.PI
        const x = Math.cos(angle) * DOME_RADIUS
        const y = Math.sin(angle) * DOME_RADIUS
        points.push(view.local([x, y, 0]), view.local([x * 0.6, y * 0.6, DOME_HEIGHT * 0.8]))
    }
    points.push(view.local([0, 0, DOME_HEIGHT]))
    return hull(points)
}
