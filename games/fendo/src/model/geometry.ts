import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'

// Fendo is played on 7×7, or on 9×9 and 11×11 in the larger-board variant. Columns run A, B, …
// from White's left and rows 1, 2, … from White's side.
export type BoardSize = Type.Static<typeof BoardSize>
export const BoardSize = Type.Union([Type.Literal(7), Type.Literal(9), Type.Literal(11)])

export const BOARD_SIZES: readonly BoardSize[] = [7, 9, 11]

const LARGEST_SIZE = 11
export const MOST_SQUARES = LARGEST_SIZE * LARGEST_SIZE

// A square is numbered row by row from A1: column + size × row.
export type Square = Type.Static<typeof Square>
export const Square = Type.Integer({ minimum: 0, maximum: MOST_SQUARES - 1 })

// A groove between two neighbouring squares, named from the lower-numbered square: 2 × square for
// the groove on its right, 2 × square + 1 for the groove above it.
export type Edge = Type.Static<typeof Edge>
export const Edge = Type.Integer({ minimum: 0, maximum: 2 * MOST_SQUARES - 1 })

export enum Side {
    Right = 'right',
    Top = 'top',
    Left = 'left',
    Bottom = 'bottom'
}

export const SIDES: readonly Side[] = [Side.Right, Side.Top, Side.Left, Side.Bottom]

const STEPS: Record<Side, { dx: number; dy: number }> = {
    [Side.Right]: { dx: 1, dy: 0 },
    [Side.Top]: { dx: 0, dy: 1 },
    [Side.Left]: { dx: -1, dy: 0 },
    [Side.Bottom]: { dx: 0, dy: -1 }
}

const LETTERS = 'ABCDEFGHIJK'

export function isBoardSize(value: number): value is BoardSize {
    return BOARD_SIZES.some((size) => size === value)
}

export function isTurn(from: Side, to: Side): boolean {
    return STEPS[from].dx !== 0 ? STEPS[to].dx === 0 : STEPS[to].dy === 0
}

// The squares, grooves and names of one board size. Every lookup that takes a number checks it is
// a whole number on this board, since actions can carry any number.
export class Geometry {
    readonly squareCount: number
    readonly squares: readonly Square[]
    readonly edges: readonly Edge[]
    private readonly neighbors: readonly (readonly (Square | undefined)[])[]

    constructor(readonly size: BoardSize) {
        this.squareCount = size * size
        this.squares = Array.from({ length: this.squareCount }, (_, square) => square)
        this.neighbors = this.squares.map((square) =>
            SIDES.map((side) => {
                const { dx, dy } = STEPS[side]
                return this.at(this.column(square) + dx, this.row(square) + dy)
            })
        )
        this.edges = this.squares.flatMap((square) =>
            [Side.Right, Side.Top].flatMap((side) => {
                const edge = this.edgeOn(square, side)
                return edge === undefined ? [] : [edge]
            })
        )
    }

    isSquare(value: number): value is Square {
        return Number.isInteger(value) && value >= 0 && value < this.squareCount
    }

    isEdge(value: number): value is Edge {
        if (!Number.isInteger(value) || value < 0) return false
        const square = Math.floor(value / 2)
        if (!this.isSquare(square)) return false
        return this.neighbor(square, value % 2 === 0 ? Side.Right : Side.Top) !== undefined
    }

    column(square: Square): number {
        return square % this.size
    }

    row(square: Square): number {
        return Math.floor(square / this.size)
    }

    at(column: number, row: number): Square | undefined {
        if (column < 0 || row < 0 || column >= this.size || row >= this.size) return undefined
        return column + row * this.size
    }

    neighbor(square: Square, side: Side): Square | undefined {
        return this.neighbors[square][SIDES.indexOf(side)]
    }

    // The groove on one side of a square; none along the board's rim.
    edgeOn(square: Square, side: Side): Edge | undefined {
        const neighbor = this.neighbor(square, side)
        if (neighbor === undefined) return undefined
        switch (side) {
            case Side.Right:
                return 2 * square
            case Side.Top:
                return 2 * square + 1
            case Side.Left:
                return 2 * neighbor
            case Side.Bottom:
                return 2 * neighbor + 1
        }
    }

    edgesAround(square: Square): Edge[] {
        return SIDES.flatMap((side) => {
            const edge = this.edgeOn(square, side)
            return edge === undefined ? [] : [edge]
        })
    }

    // The two squares a groove parts, lower-numbered first.
    squaresOf(edge: Edge): [Square, Square] {
        const square = Math.floor(edge / 2)
        const other = this.neighbor(square, edge % 2 === 0 ? Side.Right : Side.Top)
        assertExists(other, `${edge} is not a groove on a ${this.size}×${this.size} board`)
        return [square, other]
    }

    isVertical(edge: Edge): boolean {
        return edge % 2 === 0
    }

    // Which side of the square the groove lies on.
    sideOf(square: Square, edge: Edge): Side {
        const side = SIDES.find((candidate) => this.edgeOn(square, candidate) === edge)
        assertExists(side, `${edge} is not a side of ${square}`)
        return side
    }

    squareName(square: Square): string {
        return `${LETTERS[this.column(square)]}${this.row(square) + 1}`
    }

    columnName(column: number): string {
        return LETTERS[column]
    }

    parseSquare(name: string): Square {
        const match = /^([A-K])(1[01]|[1-9])$/.exec(name)
        const square =
            match === null ? undefined : this.at(LETTERS.indexOf(match[1]), Number(match[2]) - 1)
        assertExists(square, `${name} is not a square on a ${this.size}×${this.size} board`)
        return square
    }

    // A groove by the squares either side of it, as "D4-D5".
    edgeName(edge: Edge): string {
        const [a, b] = this.squaresOf(edge)
        return `${this.squareName(a)}-${this.squareName(b)}`
    }

    parseEdge(name: string): Edge {
        const [a, b] = name.split('-').map((part) => this.parseSquare(part))
        const edge = SIDES.map((side) => this.edgeOn(a, side)).find(
            (candidate) => candidate !== undefined && this.neighborAcross(a, candidate) === b
        )
        assertExists(edge, `${name} is not a groove`)
        return edge
    }

    neighborAcross(square: Square, edge: Edge): Square {
        const [a, b] = this.squaresOf(edge)
        return a === square ? b : a
    }

    // The centre square of a player's home row, where their first pawn starts.
    homeSquare(row: number): Square {
        const square = this.at((this.size - 1) / 2, row)
        assertExists(square, `Row ${row} is not on the board`)
        return square
    }

    majority(): number {
        return Math.floor(this.squareCount / 2) + 1
    }
}

const geometries = new Map<BoardSize, Geometry>()

export function geometryOf(size: BoardSize): Geometry {
    let geometry = geometries.get(size)
    if (geometry === undefined) {
        geometry = new Geometry(size)
        geometries.set(size, geometry)
    }
    return geometry
}
