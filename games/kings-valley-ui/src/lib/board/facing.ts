import { Color, type GameAction, type Point } from '@tabletop/common'
import { CellShape, isMovePiece, type Cell, type PieceId, type Side } from '@tabletop/kings-valley'
import type { BoardView } from './view.js'
import { nearestHeading, type PieceSet } from './looks.js'

export type Move = { from: Cell; to: Cell }

export function lastMoves(actions: readonly GameAction[]): ReadonlyMap<PieceId, Move> {
    const moves = new Map<PieceId, Move>()
    for (const action of actions) {
        if (isMovePiece(action) && action.metadata !== undefined) {
            moves.set(action.pieceId, { from: action.metadata.from, to: action.to })
        }
    }
    return moves
}

export function headingOf(view: BoardView, from: Cell, to: Cell): number {
    const way = view.heading(from, to)
    return nearestHeading((Math.atan2(-way.y, way.x) * 180) / Math.PI, view.pieceSet)
}

// The line the two sides face each other along: up the files on a square board, and on the hex
// board the long line through the valley between the kings' corners.
export function armiesLine(view: BoardView): Point {
    const { valley, size, shape } = view.geometry
    return view.heading(valley, valley + size + (shape === CellShape.Hex ? 1 : 0))
}

// Square across the first rows, from the light side's towards the dark side's: along the files on
// a square board, and on the hex board straight across the diamond between its two long edges.
function acrossLine(view: BoardView): Point {
    const { valley } = view.geometry
    const row = view.heading(valley, valley + 1)
    const armies = armiesLine(view)
    const across = { x: -row.y, y: row.x }
    const sign = across.x * armies.x + across.y * armies.y < 0 ? -1 : 1
    return { x: across.x * sign, y: across.y * sign }
}

// A piece faces the way it last moved. Until then the kings face each other, and the soldiers
// face square across from their own row towards the other side's.
export function facingOf(
    view: BoardView,
    side: Side,
    move: Move | undefined,
    king: boolean
): number {
    if (move !== undefined) return headingOf(view, move.from, move.to)
    const way = king ? armiesLine(view) : acrossLine(view)
    const up = nearestHeading((Math.atan2(-way.y, way.x) * 180) / Math.PI, view.pieceSet)
    return side === Color.White ? up : (up + 180) % 360
}

export type Turn = {
    // Anticlockwise on screen, the shorter way.
    sweep: number
    // `at` is how far round the turn each heading shows, once it is the nearest.
    through: { heading: number; at: number }[]
}

export function turnBetween(from: number, to: number, set: PieceSet): Turn {
    const sweep = ((to - from + 540) % 360) - 180
    const through: Turn['through'] = []
    if (sweep === 0) return { sweep, through }
    for (let step = 1; step <= 24; step++) {
        const at = step / 24
        const heading = nearestHeading(from + sweep * at, set)
        if (heading !== (through.at(-1)?.heading ?? from)) through.push({ heading, at })
    }
    return { sweep, through }
}
