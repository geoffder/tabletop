import * as Type from 'typebox'

// The city is a 4 × 5 array of tiles, each four lots in a 2 × 2 square: 8 columns, A to H, and
// 10 rows, 1 to 10, as the rulebook names them.
export const COLUMNS = 8
export const ROWS = 10
export const LOT_COUNT = COLUMNS * ROWS
export const TILE_COLUMNS = COLUMNS / 2
export const TILE_ROWS = ROWS / 2
export const TILE_COUNT = TILE_COLUMNS * TILE_ROWS

// A lot is numbered row by row from A1: column + 8 × row, both from 0.
export type Lot = Type.Static<typeof Lot>
export const Lot = Type.Integer({ minimum: 0, maximum: LOT_COUNT - 1 })

export type TileIndex = Type.Static<typeof TileIndex>
export const TileIndex = Type.Integer({ minimum: 0, maximum: TILE_COUNT - 1 })

// The lot of its tile that carries the guild icon: 0 the lower left (towards A1), then round
// anticlockwise, 1 lower right, 2 upper right, 3 upper left.
export type Corner = Type.Static<typeof Corner>
export const Corner = Type.Integer({ minimum: 0, maximum: 3 })

export const CORNERS: readonly Corner[] = [0, 1, 2, 3]

const CORNER_OFFSETS: readonly { dx: number; dy: number }[] = [
    { dx: 0, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 1, dy: 1 },
    { dx: 0, dy: 1 }
]

const LETTERS = 'ABCDEFGH'

export function isLot(value: number): value is Lot {
    return Number.isInteger(value) && value >= 0 && value < LOT_COUNT
}

export function columnOf(lot: Lot): number {
    return lot % COLUMNS
}

export function rowOf(lot: Lot): number {
    return Math.floor(lot / COLUMNS)
}

export function lotAt(column: number, row: number): Lot | undefined {
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return undefined
    return column + row * COLUMNS
}

export function lotName(lot: Lot): string {
    return `${LETTERS[columnOf(lot)]}${rowOf(lot) + 1}`
}

export function columnName(column: number): string {
    return LETTERS[column]
}

export function parseLot(name: string): Lot {
    const match = /^([A-H])(10|[1-9])$/.exec(name)
    const lot = match === null ? undefined : lotAt(LETTERS.indexOf(match[1]), Number(match[2]) - 1)
    if (lot === undefined) throw Error(`${name} is not a lot`)
    return lot
}

export function tileOf(lot: Lot): TileIndex {
    return Math.floor(columnOf(lot) / 2) + TILE_COLUMNS * Math.floor(rowOf(lot) / 2)
}

export function cornerLot(tile: TileIndex, corner: Corner): Lot {
    const { dx, dy } = CORNER_OFFSETS[corner]
    const lot = lotAt((tile % TILE_COLUMNS) * 2 + dx, Math.floor(tile / TILE_COLUMNS) * 2 + dy)
    if (lot === undefined) throw Error(`Tile ${tile} has no corner ${corner}`)
    return lot
}

const TILE_LOTS: readonly (readonly Lot[])[] = Array.from({ length: TILE_COUNT }, (_, tile) =>
    CORNERS.map((corner) => cornerLot(tile, corner))
)

export function lotsOfTile(tile: TileIndex): readonly Lot[] {
    return TILE_LOTS[tile]
}

const NEIGHBORS: readonly (readonly Lot[])[] = Array.from({ length: LOT_COUNT }, (_, lot) =>
    [
        lotAt(columnOf(lot) + 1, rowOf(lot)),
        lotAt(columnOf(lot), rowOf(lot) + 1),
        lotAt(columnOf(lot) - 1, rowOf(lot)),
        lotAt(columnOf(lot), rowOf(lot) - 1)
    ].filter((next) => next !== undefined)
)

// Streets run north–south and east–west, never diagonally.
export function neighborsOf(lot: Lot): readonly Lot[] {
    return NEIGHBORS[lot]
}
