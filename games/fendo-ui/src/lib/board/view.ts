import type { BoardSize, Edge, Geometry, Square } from '@tabletop/fendo'
import { geometryOf } from '@tabletop/fendo'
import type { Point } from '@tabletop/common'
import { DIMENSIONS, RIM } from './dimensions.js'

// A square's width in board units.
export const CELL = 40
// Seen from the near side of the table, a square's depth shows at this share of its width.
export const TILT = DIMENSIONS.tilt
export const FLAT = 1

// Coordinate labels lie on the frame, this tall in board units.
export const LABEL_SIZE = 13
export const NARROW_LABEL_SIZE = 11
// Room round everything, and below for the zoom controls and toggles in the bottom corners.
const MARGIN = 8
const CONTROLS_ROOM = 30
// Where the labels lie across the frame: its middle.
const LABEL_REACH = DIMENSIONS.groove / 2 + DIMENSIONS.frame / 2

export type Box = { x: number; y: number; width: number; height: number }
export type Label = { key: string; text: string; at: Point }

export type QuarterTurns = 0 | 1 | 2 | 3
const QUARTER_TURNS: readonly QuarterTurns[] = [0, 1, 2, 3]

// The quarter turns a stored preference names; the preference's schema holds it to 0-3.
export function quarterTurnsOf(turns: number): QuarterTurns {
    return QUARTER_TURNS.find((turn) => turn === turns) ?? 0
}

// The board as one view shows it: seen from the near side of the table at `tilt` (1 is straight
// down), turned `quarterTurns` quarter turns. Plan coordinates are in squares from the outer
// grooves' corner at White's near left: x along the rows, y up the columns.
export class BoardView {
    readonly rise: number
    readonly flat: boolean
    readonly geometry: Geometry
    readonly frame: Box
    readonly viewBox: string
    readonly labels: readonly Label[]
    // The screen point of the board's centre on its tiles' tops.
    readonly middle: Point

    constructor(
        readonly size: BoardSize,
        readonly tilt: number,
        readonly quarterTurns: QuarterTurns
    ) {
        this.rise = Math.sqrt(1 - tilt * tilt)
        this.flat = tilt === FLAT
        this.geometry = geometryOf(size)
        this.middle = this.at(size / 2, size / 2)
        this.labels = this.makeLabels()
        this.frame = this.makeFrame()
        this.viewBox = `${round(this.frame.x)} ${round(this.frame.y)} ${round(this.frame.width)} ${round(this.frame.height)}`
    }

    // A point of the board's plan on screen, `height` squares above the tiles' tops.
    at(x: number, y: number, height = 0): Point {
        const [u, w] = this.turn(x, y)
        return { x: u * CELL, y: w * CELL * this.tilt - this.lift(height) }
    }

    centre(square: Square, height = 0): Point {
        const g = this.geometry
        return this.at(g.column(square) + 0.5, g.row(square) + 0.5, height)
    }

    // The middle of a groove.
    grooveCentre(edge: Edge): Point {
        const [a, b] = this.geometry.squaresOf(edge)
        const p = this.centre(a)
        const q = this.centre(b)
        return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
    }

    // Whether a stick in the groove lies across the screen rather than up it.
    isAcross(edge: Edge): boolean {
        const [a, b] = this.geometry.squaresOf(edge).map((square) => this.centre(square))
        return Math.abs(a.x - b.x) < Math.abs(a.y - b.y)
    }

    // A height in squares, on screen.
    lift(height: number): number {
        return height * CELL * this.rise
    }

    // The four corners of a square's tile top, inset a further `inset` squares, round from its
    // plan's near left corner.
    tileCorners(square: Square, inset = 0): Point[] {
        const g = this.geometry
        const edge = DIMENSIONS.groove / 2 + inset
        const a = g.column(square) + edge
        const b = g.column(square) + 1 - edge
        const c = g.row(square) + edge
        const d = g.row(square) + 1 - edge
        return [this.at(a, c), this.at(b, c), this.at(b, d), this.at(a, d)]
    }

    // The four corners of a band along a groove, `half` squares either side of its line and
    // reaching `reach` squares each way along it from its middle.
    grooveCorners(edge: Edge, half: number, reach: number): Point[] {
        const g = this.geometry
        const [a] = g.squaresOf(edge)
        const column = g.column(a)
        const row = g.row(a)
        if (g.isVertical(edge)) {
            const x = column + 1
            const y = row + 0.5
            return [
                this.at(x - half, y - reach),
                this.at(x + half, y - reach),
                this.at(x + half, y + reach),
                this.at(x - half, y + reach)
            ]
        }
        const x = column + 0.5
        const y = row + 1
        return [
            this.at(x - reach, y - half),
            this.at(x + reach, y - half),
            this.at(x + reach, y + half),
            this.at(x - reach, y + half)
        ]
    }

    // Nearer the viewer sorts later; ties go left to right.
    depthOf(point: Point): number {
        return point.y * 1000 + point.x
    }

    private turn(x: number, y: number): [number, number] {
        const n = this.size
        switch (this.quarterTurns) {
            case 0:
                return [x, n - y]
            case 1:
                return [y, x]
            case 2:
                return [n - x, y]
            case 3:
                return [n - y, n - x]
        }
    }

    // Letters along one end of the columns and numbers along one end of the rows, on the frame:
    // at whichever end lies nearest you, and on your left.
    private makeLabels(): Label[] {
        const n = this.size
        const towards = (dx: number, dy: number) => {
            const from = this.at(0, 0)
            const to = this.at(dx, dy)
            return to.y - from.y + from.x - to.x
        }
        const columnEnd = towards(0, -1) > towards(0, 1) ? -LABEL_REACH : n + LABEL_REACH
        const rowEnd = towards(-1, 0) > towards(1, 0) ? -LABEL_REACH : n + LABEL_REACH
        const labels: Label[] = []
        for (let i = 0; i < n; i += 1) {
            labels.push(
                {
                    key: `c-${i}`,
                    text: this.geometry.columnName(i),
                    at: this.at(i + 0.5, columnEnd)
                },
                { key: `r-${i}`, text: `${i + 1}`, at: this.at(rowEnd, i + 0.5) }
            )
        }
        return labels
    }

    // The board, the tops of the pawns on its far row, and its face and shadow below its near
    // edge.
    private makeFrame(): Box {
        const n = this.size
        const corners = [this.at(-RIM, -RIM), this.at(n + RIM, n + RIM)]
        const left = Math.min(...corners.map((p) => p.x)) - MARGIN
        const right = Math.max(...corners.map((p) => p.x)) + MARGIN
        const far = Math.min(...corners.map((p) => p.y))
        const near = Math.max(...corners.map((p) => p.y))
        const pawnTop = this.lift(DIMENSIONS.pawn.height) - (RIM - 0.5) * CELL * this.tilt
        const upper = far - Math.max(0, pawnTop) - MARGIN
        const bottom = near + this.lift(DIMENSIONS.depth) + MARGIN + CONTROLS_ROOM
        return { x: left, y: upper, width: right - left, height: bottom - upper }
    }
}

export function round(value: number): number {
    return Math.round(value * 100) / 100
}

export function pathOf(points: readonly Point[]): string {
    return `M${points.map((p) => `${round(p.x)} ${round(p.y)}`).join(' L')} Z`
}

const VIEWS = new Map<string, BoardView>()

export function boardView(size: BoardSize, flat: boolean, quarterTurns: QuarterTurns): BoardView {
    const key = `${size}-${flat}-${quarterTurns}`
    let view = VIEWS.get(key)
    if (view === undefined) {
        view = new BoardView(size, flat ? FLAT : TILT, quarterTurns)
        VIEWS.set(key, view)
    }
    return view
}
