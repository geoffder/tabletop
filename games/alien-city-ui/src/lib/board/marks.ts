import type { Lot } from '@tabletop/alien-city'
import type { Point } from '@tabletop/common'
import { CELL, pathOf, round, type BoardView } from './view.js'

// Each kind of mark is one path over all its lots, so a position with many choices adds a few
// elements, not one per lot.

export function lotsPath(view: BoardView, lots: Iterable<Lot>, inset = 0): string {
    return [...lots].map((lot) => pathOf(view.lotCorners(lot, inset))).join(' ')
}

// Each lot's square, `inset` lots in from its edges, its corners rounded `corner` lots, lying on
// the tiles.
export function plotsPath(
    view: BoardView,
    lots: Iterable<Lot>,
    inset: number,
    corner: number
): string {
    const half = (0.5 - inset) * CELL
    const rx = corner * CELL
    const ry = rx * view.tilt
    const w = half - rx
    const h = (half - rx) * view.tilt
    return [...lots]
        .map((lot) => {
            const { x, y } = view.centre(lot)
            const arc = (dx: number, dy: number) =>
                `a${round(rx)} ${round(ry)} 0 0 1 ${round(dx)} ${round(dy)}`
            return (
                `M${round(x - w)} ${round(y - h - ry)}h${round(2 * w)}${arc(rx, ry)}` +
                `v${round(2 * h)}${arc(-rx, ry)}h${round(-2 * w)}${arc(-rx, -ry)}` +
                `v${round(-2 * h)}${arc(rx, -ry)}Z`
            )
        })
        .join(' ')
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
