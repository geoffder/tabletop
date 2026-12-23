import type { Edge, Square } from '@tabletop/fendo'
import type { Point } from '@tabletop/common'
import { CELL, pathOf, round, type BoardView } from './view.js'

// Each kind of mark is one path over all its squares, so a position with many choices adds a few
// elements, not one per square.

// The squares' tile tops, each inset a further `inset` of a square.
export function tilesPath(view: BoardView, squares: Iterable<Square>, inset = 0): string {
    return [...squares].map((square) => pathOf(view.tileCorners(square, inset))).join(' ')
}

// Each side of a tile's top as its own path, so a dash pattern starts and ends at its corners.
export function tileSidesOf(view: BoardView, square: Square, inset = 0): string[] {
    const corners = view.tileCorners(square, inset)
    return corners.map((corner, index) => {
        const next = corners[(index + 1) % corners.length]
        return `M${round(corner.x)} ${round(corner.y)} L${round(next.x)} ${round(next.y)}`
    })
}

// A circle lying on the tiles, `radius` squares across, round `at`: an ellipse foreshortened by
// the tilt, drawn as two arcs.
function ellipse(view: BoardView, at: Point, radius: number): string {
    const rx = round(radius * CELL)
    const ry = round(radius * CELL * view.tilt)
    const left = round(at.x - radius * CELL)
    const right = round(at.x + radius * CELL)
    const y = round(at.y)
    return `M${left} ${y} A${rx} ${ry} 0 1 0 ${right} ${y} A${rx} ${ry} 0 1 0 ${left} ${y} Z`
}

// Circles of `radius` squares lying on the middle of each square's tile.
export function spotsPath(view: BoardView, squares: Iterable<Square>, radius: number): string {
    return [...squares].map((square) => ellipse(view, view.centre(square), radius)).join(' ')
}

// Bands along each groove, `half` a square either side of its line, `reach` each way along it.
export function groovesPath(
    view: BoardView,
    edges: Iterable<Edge>,
    half: number,
    reach: number
): string {
    return [...edges].map((edge) => pathOf(view.grooveCorners(edge, half, reach))).join(' ')
}
