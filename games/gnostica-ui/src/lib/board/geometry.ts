import type { Point } from '@tabletop/common'
import { Facing, type Space } from '@tabletop/gnostica'

// Table units are half millimetres, as the pyramids' (board/pyramid.ts): a tarot card is about
// 70 × 120 mm.
export const CARD_SHORT = 140
export const CARD_LONG = 240
export const SQUARE_SIDE = 172
const GAP = 10

// How far a card of this shape is from a tarot card's 7:12 towards a square tile, 0 to 1, lying
// either way: a card flying between the two changes shape on the way (animators/cardFlights),
// its art, coins and lettering moving between where each shape has them.
export function squareness(width: number, height: number): number {
    const long = Math.max(width, height) / Math.min(width, height)
    const tarot = CARD_LONG / CARD_SHORT
    return Math.min(1, Math.max(0, (tarot - long) / (tarot - 1)))
}

// Tarot cards lie in a basket weave, as in the rulebook's picture: every other space turned a
// quarter, the spaces a step of the cards' mean side apart, so neighbours never overlap. Square
// tiles sit in a plain grid. Turned, the whole table is seen from its east side, a quarter round:
// the board's long way may then fit the screen better, as on a phone held upright.
export type CardLayout = {
    readonly square: boolean
    readonly turned: boolean
    readonly pitch: number
    // How large the pyramids are drawn: as large as lets three large pyramids share a card clear
    // of a major's coins, whichever ways they lie (slots.ts, coins.ts).
    readonly pieceScale: number
    // How far a pyramid alone on a minimal face stands aside from its emblem, as a share of its
    // size (minimalLook's dodge); none on the tarot art.
    readonly dodge?: number
    // Whether the cards show their minimal faces, which name only the majors.
    readonly plain?: boolean
}

const TAROT = { square: false, pitch: (CARD_LONG + CARD_SHORT) / 2 + GAP, pieceScale: 1.07 }
const SQUARE = { square: true, pitch: SQUARE_SIDE + GAP, pieceScale: 0.93 }

const LAYOUTS: Record<string, CardLayout> = {
    tarot: { ...TAROT, turned: false },
    'tarot-turned': { ...TAROT, turned: true },
    square: { ...SQUARE, turned: false },
    'square-turned': { ...SQUARE, turned: true }
}

export function cardLayout(square: boolean, turned = false): CardLayout {
    const layout = LAYOUTS[`${square ? 'square' : 'tarot'}${turned ? '-turned' : ''}`]
    if (!layout) throw Error('Every layout is listed')
    return layout
}

// A space's centre on the table: x to the right, y away from the viewer. North is away, or to
// the right when the table is turned.
export function planCentre(layout: CardLayout, space: Space): Point {
    return layout.turned
        ? { x: -space.y * layout.pitch, y: -space.x * layout.pitch }
        : { x: space.x * layout.pitch, y: -space.y * layout.pitch }
}

// Which way a facing points on the table as it is seen: turned, north points right.
export function tableFacing(layout: CardLayout, facing: Facing): Facing {
    if (!layout.turned) return facing
    switch (facing) {
        case Facing.North:
            return Facing.East
        case Facing.East:
            return Facing.South
        case Facing.South:
            return Facing.West
        case Facing.West:
            return Facing.North
        default:
            return facing
    }
}

// Where the rulebook's weave lays a card across the table rather than along it.
export function liesAcross(layout: CardLayout, space: Space): boolean {
    return !layout.square && ((space.x + space.y) % 2 === 0) !== layout.turned
}

// A card's footprint: its extent across the table and away from the viewer.
export function cardFootprint(layout: CardLayout, space: Space): { across: number; deep: number } {
    if (layout.square) return { across: SQUARE_SIDE, deep: SQUARE_SIDE }
    return liesAcross(layout, space)
        ? { across: CARD_LONG, deep: CARD_SHORT }
        : { across: CARD_SHORT, deep: CARD_LONG }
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
