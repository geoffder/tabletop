import { PyramidSize, PyramidStock } from '@tabletop/card-territory'

export {
    DIRECTIONS,
    Facing,
    FACINGS,
    pips,
    PYRAMID_SIZES,
    PyramidSize,
    sizeName
} from '@tabletop/card-territory'

export const MAX_FACTIONS = 6
export const PER_SIZE = 5

// Each colour's fifteen pyramids: ids by colour, then size, then one of five.
export const STOCK = new PyramidStock(PER_SIZE, MAX_FACTIONS)
export const PIECES_PER_FACTION = STOCK.perFaction
export const PIECE_COUNT = STOCK.pieceCount
export const FactionId = STOCK.factionId
export const PieceId = STOCK.pieceId

export function isPieceId(value: number): boolean {
    return STOCK.isPieceId(value)
}

export function pieceFaction(pieceId: number): number {
    return STOCK.factionOf(pieceId)
}

export function pieceSize(pieceId: number): PyramidSize {
    return STOCK.sizeOf(pieceId)
}

export function piecesOf(factionId: number, size: PyramidSize): number[] {
    return STOCK.piecesOf(factionId, size)
}

// The small pyramid a colour sets aside for the Star Wheel: its last small one.
export function zodiacPiece(factionId: number): number {
    return factionId * PIECES_PER_FACTION + PER_SIZE - 1
}
