import type { Lot } from '@tabletop/alien-city'
import type { Point } from '@tabletop/common'
import { CELL, pathOf, round, type BoardView } from './view.js'

// Each kind of mark is one path over all its lots, so a position with many choices adds a few
// elements, not one per lot.

export function lotsPath(view: BoardView, lots: Iterable<Lot>, inset = 0): string {
    return [...lots].map((lot) => pathOf(view.lotCorners(lot, inset))).join(' ')
}

// A ring of `radius` lots lying on the tiles round each lot's middle, as two arcs.
export function ringsPath(view: BoardView, lots: Iterable<Lot>, radius: number): string {
    const rx = round(radius * CELL)
    const ry = round(radius * CELL * view.tilt)
    return [...lots]
        .map((lot) => {
            const { x, y } = view.centre(lot)
            return `M${round(x - rx)} ${round(y)} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`
        })
        .join(' ')
}

// The streets as lines between the middles of neighbouring empty lots.
export function linksPath(view: BoardView, links: Iterable<[Lot, Lot]>): string {
    return [...links]
        .map(([a, b]) => {
            const p = view.centre(a)
            const q = view.centre(b)
            return `M${round(p.x)} ${round(p.y)}L${round(q.x)} ${round(q.y)}`
        })
        .join('')
}

// A line from one lot's middle through each lot of a walk to another's.
export function walkPath(view: BoardView, from: Lot, steps: readonly Lot[], to: Lot): string {
    const points: Point[] = [from, ...steps, to].map((lot) => view.centre(lot))
    return points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`)
        .join('')
}

export function polygonPath(points: readonly Point[], at: Point): string {
    return pathOf(points.map((point) => ({ x: point.x + at.x, y: point.y + at.y })))
}
