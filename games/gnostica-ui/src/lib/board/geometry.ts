import type { Point } from '@tabletop/common'
import { Facing, type Space } from '@tabletop/gnostica'

// Table units are half millimetres, as the pyramids' (board/pyramid.ts): a tarot card is about
// 70 × 120 mm.
export const CARD_SHORT = 140
export const CARD_LONG = 240
export const SQUARE_SIDE = 172
const GAP = 10

// Tarot cards lie in a basket weave, as in the rulebook's picture: every other space turned a
// quarter, the spaces a step of the cards' mean side apart, so neighbours never overlap. Square
// tiles sit in a plain grid.
export type CardLayout = {
    readonly square: boolean
    readonly pitch: number
    // The pyramids drawn larger than the cards would have them, so they read against the art.
    readonly pieceScale: number
}

export const TAROT_LAYOUT: CardLayout = {
    square: false,
    pitch: (CARD_LONG + CARD_SHORT) / 2 + GAP,
    pieceScale: 1.55
}
export const SQUARE_LAYOUT: CardLayout = { square: true, pitch: SQUARE_SIDE + GAP, pieceScale: 1.3 }

export function cardLayout(square: boolean): CardLayout {
    return square ? SQUARE_LAYOUT : TAROT_LAYOUT
}

// A space's centre on the table: x to the right, y away from the viewer (north is away).
export function planCentre(layout: CardLayout, space: Space): Point {
    return { x: space.x * layout.pitch, y: -space.y * layout.pitch }
}

// Where the rulebook's weave lays a card across the table rather than along it.
export function liesAcross(layout: CardLayout, space: Space): boolean {
    return !layout.square && (space.x + space.y) % 2 === 0
}

// A card's footprint: its extent across the table and away from the viewer.
export function cardFootprint(layout: CardLayout, space: Space): { across: number; deep: number } {
    if (layout.square) return { across: SQUARE_SIDE, deep: SQUARE_SIDE }
    return liesAcross(layout, space)
        ? { across: CARD_LONG, deep: CARD_SHORT }
        : { across: CARD_SHORT, deep: CARD_LONG }
}

// Where each of a space's pyramids stands, as offsets from its centre on the table, in the
// order they came: along the card's long side on a tarot card, in a triangle on a square tile.
export function slotOffsets(layout: CardLayout, space: Space, count: number): Point[] {
    if (count <= 0) return []
    if (layout.square) return squareSlots(count)
    const { across, deep } = cardFootprint(layout, space)
    const along = across > deep
    const long = Math.max(across, deep)
    const short = Math.min(across, deep)
    const step = Math.min(long / 3, (long * 0.86) / Math.max(count, 1))
    // Zigzag across the card, so lying neighbours overlap less.
    const sway = count > 1 ? short * 0.14 : 0
    return Array.from({ length: count }, (_, index) => {
        const offset = (index - (count - 1) / 2) * step
        const side = index % 2 === 0 ? -sway : sway
        return along ? { x: offset, y: side } : { x: side, y: -offset }
    })
}

const TRIANGLE: Point[] = [
    { x: -0.24, y: -0.17 },
    { x: 0.24, y: -0.17 },
    { x: 0, y: 0.22 }
]

function squareSlots(count: number): Point[] {
    const side = SQUARE_SIDE
    if (count === 1) return [{ x: 0, y: 0 }]
    if (count === 2)
        return [
            { x: -0.22 * side, y: 0.12 * side },
            { x: 0.22 * side, y: -0.12 * side }
        ]
    if (count === 3) return TRIANGLE.map((point) => ({ x: point.x * side, y: point.y * side }))
    const columns = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / columns)
    const step = (side * 0.78) / columns
    return Array.from({ length: count }, (_, index) => ({
        x: ((index % columns) - (columns - 1) / 2) * step,
        y: ((rows - 1) / 2 - Math.floor(index / columns)) * step
    }))
}

// How a lying pyramid's tip is turned, in radians round from pointing away from the viewer.
export function headingOf(facing: Exclude<Facing, Facing.Up>): number {
    switch (facing) {
        case Facing.North:
            return 0
        case Facing.East:
            return Math.PI / 2
        case Facing.South:
            return Math.PI
        case Facing.West:
            return (3 * Math.PI) / 2
    }
}

// Upright pyramids stand turned a little, so two faces show rather than one flat triangle.
export const STANDING_YAW = 0.42
