import type { Point } from '@tabletop/common'

// How far something reaches on the table: across, and away from the viewer.
export type Footprint = { readonly across: number; readonly deep: number }

// Where each of a space's pyramids stands, as offsets from its card's centre, in the order they
// came. A few arrangements are tried in turn, each laid out from the room the pyramids take as
// they lie or stand: the first in which none overlaps another or reaches off the card is used,
// or failing any, the least crowded. A space holds at most three pyramids, and three large ones
// fit a card at the layout's piece scale, however they lie.
export function slotOffsets(card: Footprint, pieces: readonly Footprint[]): Point[] {
    if (pieces.length === 0) return []
    if (pieces.length === 1) return [{ x: 0, y: 0 }]
    const tolerance = 0.005 * Math.min(...pieces.map(({ across, deep }) => across * deep))
    let best: Point[] | undefined
    let least = Infinity
    for (const offsets of arrangements(card, pieces)) {
        const crowding = crowdingOf(card, pieces, offsets)
        if (crowding <= tolerance) return offsets
        if (crowding < least) {
            least = crowding
            best = offsets
        }
    }
    return best ?? pieces.map(() => ({ x: 0, y: 0 }))
}

// Arrangements are laid out along one of the card's sides, `along`, with `beside` the other.
type Size = { along: number; beside: number }
type Spot = { along: number; beside: number }

// Lined up along the card's long side first (across on a square tile), so that on the tilted
// table pyramids stand side by side rather than one before another where it can.
function* arrangements(card: Footprint, pieces: readonly Footprint[]): Generator<Point[]> {
    const acrossFirst = card.across >= card.deep
    for (const across of [acrossFirst, !acrossFirst]) {
        const size = (footprint: Footprint): Size =>
            across
                ? { along: footprint.across, beside: footprint.deep }
                : { along: footprint.deep, beside: footprint.across }
        const back = (spot: Spot): Point =>
            across ? { x: spot.along, y: spot.beside } : { x: spot.beside, y: spot.along }
        const area = size(card)
        const sizes = pieces.map(size)
        // A line running away from the viewer sways from side to side, so the pyramids in front
        // hide less of those behind.
        yield row(area, sizes, across ? 0 : SWAY).map(back)
        if (sizes.length >= 3) {
            yield zigzag(area, sizes).map(back)
        }
        if (sizes.length === 3) {
            for (const lone of [0, 1, 2]) {
                for (const end of [1, -1]) {
                    yield loneAndPair(area, sizes, lone, end).map(back)
                }
            }
        }
    }
}

const SWAY = 0.6

// In a line, evenly spaced, each swayed `sway` of the way to alternate sides.
function row(area: Size, sizes: readonly Size[], sway: number): Spot[] {
    const alongs = spread(area.along, sizes)
    return sizes.map((size, index) => ({
        along: alongs[index] ?? 0,
        beside: (index % 2 === 0 ? -1 : 1) * sway * Math.max(0, (area.beside - size.beside) / 2)
    }))
}

// Alternate pyramids against either side, each side's evenly spaced along it: neighbours may
// then reach past one another.
function zigzag(area: Size, sizes: readonly Size[]): Spot[] {
    const sides = [0, 1].map((side) => sizes.filter((_, index) => index % 2 === side))
    const alongs = sides.map((side) => spread(area.along, side))
    return sizes.map((size, index) => {
        const side = index % 2
        return {
            along: alongs[side]?.[Math.floor(index / 2)] ?? 0,
            beside: (side === 0 ? -1 : 1) * Math.max(0, (area.beside - size.beside) / 2)
        }
    })
}

// One pyramid against an end of the card, the other two side by side in the rest.
function loneAndPair(area: Size, sizes: readonly Size[], lone: number, end: number): Spot[] {
    const alone = sizes[lone]
    if (!alone) return []
    const pair = [0, 1, 2].filter((index) => index !== lone)
    const besides = spread(
        area.beside,
        pair
            .map((index) => sizes[index] ?? alone)
            .map(({ along, beside }) => ({
                along: beside,
                beside: along
            }))
    )
    const rest = -end * (alone.along / 2)
    return sizes.map((_, index) =>
        index === lone
            ? { along: end * (area.along / 2 - alone.along / 2), beside: 0 }
            : { along: rest, beside: besides[pair.indexOf(index)] ?? 0 }
    )
}

// Centres along a length for things of the given sizes in order, with equal gaps between them
// and at either end; the gaps go below nothing when they do not fit.
function spread(length: number, sizes: readonly Size[]): number[] {
    const total = sizes.reduce((sum, { along }) => sum + along, 0)
    const gap = (length - total) / (sizes.length + 1)
    let at = -length / 2 + gap
    return sizes.map(({ along }) => {
        const centre = at + along / 2
        at += along + gap
        return centre
    })
}

type Box = { left: number; right: number; near: number; far: number }

function boxOf(footprint: Footprint, at: Point): Box {
    return {
        left: at.x - footprint.across / 2,
        right: at.x + footprint.across / 2,
        near: at.y - footprint.deep / 2,
        far: at.y + footprint.deep / 2
    }
}

function overlap(a: Box, b: Box): number {
    const across = Math.min(a.right, b.right) - Math.max(a.left, b.left)
    const deep = Math.min(a.far, b.far) - Math.max(a.near, b.near)
    return across > 0 && deep > 0 ? across * deep : 0
}

// How much the pyramids cover one another, and reach off the card.
function crowdingOf(card: Footprint, pieces: readonly Footprint[], offsets: Point[]): number {
    const boxes = pieces.map((piece, index) => boxOf(piece, offsets[index] ?? { x: 0, y: 0 }))
    const cardBox = boxOf(card, { x: 0, y: 0 })
    let crowding = 0
    boxes.forEach((box, index) => {
        const area = (box.right - box.left) * (box.far - box.near)
        crowding += area - overlap(box, cardBox)
        for (const other of boxes.slice(index + 1)) crowding += overlap(box, other)
    })
    return crowding
}
