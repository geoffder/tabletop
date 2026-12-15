import * as Type from 'typebox'

export const MAX_FACTIONS = 6
export const PER_SIZE = 5
export const PIECES_PER_FACTION = PER_SIZE * 3
export const PIECE_COUNT = MAX_FACTIONS * PIECES_PER_FACTION

export enum PyramidSize {
    Small = 1,
    Medium = 2,
    Large = 3
}

export const PYRAMID_SIZES = [PyramidSize.Small, PyramidSize.Medium, PyramidSize.Large] as const

// Which way a pyramid points: straight up, or lying towards one of the four sides of the table.
// North is up the board (towards smaller y).
export enum Facing {
    Up = 'up',
    North = 'north',
    East = 'east',
    South = 'south',
    West = 'west'
}

export const FACINGS = [Facing.Up, Facing.North, Facing.East, Facing.South, Facing.West] as const
export const DIRECTIONS = [Facing.North, Facing.East, Facing.South, Facing.West] as const

export const FactionId = Type.Integer({ minimum: 0, maximum: MAX_FACTIONS - 1 })

// Each colour's fifteen pyramids: ids by colour, then size, then one of five.
export const PieceId = Type.Integer({ minimum: 0, maximum: PIECE_COUNT - 1 })

export function isPieceId(value: number): boolean {
    return Number.isInteger(value) && value >= 0 && value < PIECE_COUNT
}

export function pieceFaction(pieceId: number): number {
    return Math.floor(pieceId / PIECES_PER_FACTION)
}

export function pieceSize(pieceId: number): PyramidSize {
    const index = Math.floor((pieceId % PIECES_PER_FACTION) / PER_SIZE)
    const size = PYRAMID_SIZES[index]
    if (size === undefined) throw Error(`Piece ${pieceId} has no size`)
    return size
}

export function piecesOf(factionId: number, size: PyramidSize): number[] {
    const first = factionId * PIECES_PER_FACTION + (size - 1) * PER_SIZE
    return Array.from({ length: PER_SIZE }, (_, index) => first + index)
}

// The small pyramid a colour sets aside for the Star Wheel: its last small one.
export function zodiacPiece(factionId: number): number {
    return factionId * PIECES_PER_FACTION + PER_SIZE - 1
}

export function pips(size: PyramidSize): number {
    return size
}

export function sizeName(size: PyramidSize): string {
    return size === PyramidSize.Small ? 'small' : size === PyramidSize.Medium ? 'medium' : 'large'
}
