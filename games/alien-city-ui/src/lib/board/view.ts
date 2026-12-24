import {
    columnName,
    columnOf,
    COLUMNS,
    rowOf,
    ROWS,
    TILE_COLUMNS,
    type Lot,
    type TileIndex
} from '@tabletop/alien-city'
import type { Point } from '@tabletop/common'

// A lot's width in board units.
export const CELL = 40
// Seen from the near side of the table, a lot's depth shows at this share of its width.
export const TILT = 0.75
export const FLAT = 1

// Lengths and heights in lots. The frame round the city: how wide its rim is, and how far its
// plinth stands above the table.
export const RIM_WIDTH = 0.62
export const BOARD_DEPTH = 0.22
// How far the frame's rim stands proud of the tiles, and the room the board's shadow takes round
// its plan.
export const FRAME_RISE = 0.05
export const SHADOW_ROOM = 1.2
// The tallest a structure stands, a capped tower, which the far row needs room above it for.
export const PIECE_TOP = 1.55

// Coordinate labels are engraved in the rim, this tall in board units.
export const LABEL_SIZE = 13
const MARGIN = 6
// Below the board, for the zoom controls and the view menu in its corners.
const CONTROLS_ROOM = 30

export type Box = { x: number; y: number; width: number; height: number }
export type Label = { key: string; text: string; at: Point }
// A point of the table: x lots to the right of A1's left edge, y lots beyond its near edge, z lots
// up from the tiles.
export type Vec3 = readonly [number, number, number]

// The city seen from the near side of the table at `tilt` (1 is straight down), A1 at the near
// left as the rulebook draws it.
export class BoardView {
    readonly rise: number
    readonly flat: boolean
    // Towards the viewer, for telling which faces of a piece face them.
    readonly toViewer: Vec3
    readonly frame: Box
    readonly viewBox: string
    readonly labels: readonly Label[]
    // The city's tiles; the rim round them included; and the plinth's face below the near rim.
    readonly city: Box
    readonly plan: Box
    readonly face: Box
    // The frame's picture, its far rim standing up past the plan; and the board's shadow on the
    // table, cast from the plinth's foot.
    readonly frameBox: Box
    readonly shadowBox: Box

    constructor(readonly tilt: number) {
        this.rise = Math.sqrt(1 - tilt * tilt)
        this.flat = tilt === FLAT
        this.toViewer = [0, -this.rise, tilt]
        this.city = this.boxOf(0, 0, COLUMNS, ROWS)
        this.plan = this.boxOf(-RIM_WIDTH, -RIM_WIDTH, COLUMNS + RIM_WIDTH, ROWS + RIM_WIDTH)
        this.face = {
            x: this.plan.x,
            y: this.plan.y + this.plan.height,
            width: this.plan.width,
            height: this.lift(BOARD_DEPTH)
        }
        const rimTop = this.at(-RIM_WIDTH, ROWS + RIM_WIDTH, FRAME_RISE).y
        this.frameBox = {
            x: this.plan.x,
            y: rimTop,
            width: this.plan.width,
            height: this.plan.y + this.plan.height - rimTop
        }
        const room = SHADOW_ROOM * CELL
        this.shadowBox = {
            x: this.plan.x - room,
            y: this.plan.y - room * tilt + this.lift(BOARD_DEPTH + FRAME_RISE),
            width: this.plan.width + 2 * room,
            height: this.plan.height + 2 * room * tilt
        }
        this.labels = this.makeLabels()
        this.frame = this.makeFrame()
        this.viewBox = `${round(this.frame.x)} ${round(this.frame.y)} ${round(this.frame.width)} ${round(this.frame.height)}`
    }

    // A point of the table on screen.
    at(x: number, y: number, z = 0): Point {
        return { x: x * CELL, y: (ROWS - y) * CELL * this.tilt - this.lift(z) }
    }

    project([x, y, z]: Vec3): Point {
        return this.at(x, y, z)
    }

    // A point of a piece on screen, from the point of the tiles it stands on.
    local([x, y, z]: Vec3): Point {
        return { x: x * CELL, y: -y * CELL * this.tilt - this.lift(z) }
    }

    centre(lot: Lot, z = 0): Point {
        return this.at(columnOf(lot) + 0.5, rowOf(lot) + 0.5, z)
    }

    // A height in lots, on screen.
    lift(height: number): number {
        return height * CELL * this.rise
    }

    // The four corners of a lot inset `inset` lots, round from its near left corner.
    lotCorners(lot: Lot, inset = 0): Point[] {
        const a = columnOf(lot) + inset
        const b = columnOf(lot) + 1 - inset
        const c = rowOf(lot) + inset
        const d = rowOf(lot) + 1 - inset
        return [this.at(a, c), this.at(b, c), this.at(b, d), this.at(a, d)]
    }

    // A tile's top-left corner on screen.
    tileCorner(tile: TileIndex): Point {
        const column = (tile % TILE_COLUMNS) * 2
        const row = Math.floor(tile / TILE_COLUMNS) * 2
        return this.at(column, row + 2)
    }

    // Nearer the viewer sorts later; ties go left to right.
    depthOf(lot: Lot): number {
        return (ROWS - rowOf(lot)) * 100 + columnOf(lot)
    }

    private boxOf(left: number, near: number, right: number, far: number): Box {
        const a = this.at(left, far)
        const b = this.at(right, near)
        return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
    }

    // Letters along the near rim and numbers up the left, engraved in the rim's top.
    private makeLabels(): Label[] {
        const middle = RIM_WIDTH / 2
        const labels: Label[] = []
        for (let column = 0; column < COLUMNS; column += 1) {
            labels.push({
                key: `c-${column}`,
                text: columnName(column),
                at: this.at(column + 0.5, -middle)
            })
        }
        for (let row = 0; row < ROWS; row += 1) {
            labels.push({ key: `r-${row}`, text: `${row + 1}`, at: this.at(-middle, row + 0.5) })
        }
        return labels
    }

    private makeFrame(): Box {
        const plan = this.plan
        const left = plan.x - MARGIN
        const upper = Math.min(plan.y, this.at(0, ROWS - 0.5, PIECE_TOP).y) - MARGIN
        const right = plan.x + plan.width + MARGIN
        const bottom = this.face.y + this.face.height + MARGIN + CONTROLS_ROOM
        return { x: left, y: upper, width: right - left, height: bottom - upper }
    }
}

export function round(value: number): number {
    return Math.round(value * 100) / 100
}

export function pathOf(points: readonly Point[]): string {
    return `M${points.map((p) => `${round(p.x)} ${round(p.y)}`).join(' L')} Z`
}

export const TILTED_VIEW = new BoardView(TILT)
export const FLAT_VIEW = new BoardView(FLAT)

export function boardView(flat: boolean): BoardView {
    return flat ? FLAT_VIEW : TILTED_VIEW
}
