import type { Point } from '@tabletop/common'

// How far something reaches on the table: across, and away from the viewer.
export type Footprint = { readonly across: number; readonly deep: number }

// A rectangle on a card, as offsets from its centre: x to the right, y away from the viewer.
export type Zone = { left: number; right: number; near: number; far: number }

// What a card shows that pyramids keep off: `clear` (its coins) always, and `spare` (its name)
// where they can.
export type KeepOff = { clear?: Zone; spare?: Zone }

// Where each of a space's pyramids stands, as offsets from its card's centre, in the order they
// came. A few arrangements are tried in turn, each laid out from the room the pyramids take as
// they lie or stand: over the whole card, then in each of the widest parts of it clear of what
// they keep off. The first in which none overlaps another, the card's edge or what they keep off
// is used; failing any, the one clear of `clear` that covers least of `spare`; failing that, the
// least crowded. A space holds at most three pyramids, and three large ones fit clear of a
// major's coins at the layout's piece scale, however they lie.
export function slotOffsets(
    card: Footprint,
    pieces: readonly Footprint[],
    { clear, spare }: KeepOff = {}
): Point[] {
    if (pieces.length === 0) return []
    const whole = zoneOf(card, { x: 0, y: 0 })
    const tolerance = 0.005 * Math.min(...pieces.map(({ across, deep }) => across * deep))
    const keptOff = [clear, spare].filter((zone) => zone !== undefined)
    let best: Point[] | undefined
    let least = { crowding: Infinity, covered: Infinity }
    for (const area of [whole, ...partsClear(whole, keptOff)]) {
        for (const offsets of arrangements(area, pieces)) {
            const crowding = crowdingOf(whole, pieces, offsets, clear)
            const covered = spare ? coverOf(pieces, offsets, spare) : 0
            if (crowding <= tolerance && covered <= tolerance) return offsets
            const better =
                crowding <= tolerance
                    ? least.crowding > tolerance || covered < least.covered
                    : crowding < least.crowding
            if (better) {
                least = { crowding, covered }
                best = offsets
            }
        }
    }
    return best ?? pieces.map(() => ({ x: 0, y: 0 }))
}

// The widest parts of `area` clear of all of `zones`, or of each alone, widest first.
function partsClear(area: Zone, zones: readonly Zone[]): Zone[] {
    const clearOfAll = zones.reduce<Zone[]>(
        (parts, zone) => parts.flatMap((part) => clearOf(part, zone)),
        [area]
    )
    const clearOfEach = zones.flatMap((zone) => clearOf(area, zone))
    const parts: Zone[] = []
    for (const part of [...clearOfAll, ...clearOfEach].toSorted((a, b) => areaOf(b) - areaOf(a))) {
        if (!sameZone(part, area) && !parts.some((known) => sameZone(known, part))) parts.push(part)
    }
    return parts
}

// The widest rectangles of `area` clear of `zone`: behind it, before it, and either side.
function clearOf(area: Zone, zone: Zone): Zone[] {
    if (overlap(area, zone) === 0) return [area]
    return [
        { ...area, near: Math.max(area.near, zone.far) },
        { ...area, far: Math.min(area.far, zone.near) },
        { ...area, left: Math.max(area.left, zone.right) },
        { ...area, right: Math.min(area.right, zone.left) }
    ].filter((part) => part.right > part.left && part.far > part.near)
}

function sameZone(a: Zone, b: Zone): boolean {
    return a.left === b.left && a.right === b.right && a.near === b.near && a.far === b.far
}

function areaOf(zone: Zone): number {
    return (zone.right - zone.left) * (zone.far - zone.near)
}

// Arrangements are laid out along one of the card's sides, `along`, with `beside` the other.
type Size = { along: number; beside: number }
type Spot = { along: number; beside: number }

// Laid out in `zone`, lined up along its long side first (across on a square tile), so that on the tilted
// table pyramids stand side by side rather than one before another where it can.
function* arrangements(zone: Zone, pieces: readonly Footprint[]): Generator<Point[]> {
    const room = { across: zone.right - zone.left, deep: zone.far - zone.near }
    const middle = { x: (zone.left + zone.right) / 2, y: (zone.near + zone.far) / 2 }
    if (pieces.length === 1) {
        yield [middle]
        return
    }
    const acrossFirst = room.across >= room.deep
    for (const across of [acrossFirst, !acrossFirst]) {
        const size = (footprint: Footprint): Size =>
            across
                ? { along: footprint.across, beside: footprint.deep }
                : { along: footprint.deep, beside: footprint.across }
        const back = (spot: Spot): Point =>
            across
                ? { x: middle.x + spot.along, y: middle.y + spot.beside }
                : { x: middle.x + spot.beside, y: middle.y + spot.along }
        const area = size(room)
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

function zoneOf(footprint: Footprint, at: Point): Zone {
    return {
        left: at.x - footprint.across / 2,
        right: at.x + footprint.across / 2,
        near: at.y - footprint.deep / 2,
        far: at.y + footprint.deep / 2
    }
}

function overlap(a: Zone, b: Zone): number {
    const across = Math.min(a.right, b.right) - Math.max(a.left, b.left)
    const deep = Math.min(a.far, b.far) - Math.max(a.near, b.near)
    return across > 0 && deep > 0 ? across * deep : 0
}

// How much of `zone` the pyramids cover.
function coverOf(pieces: readonly Footprint[], offsets: Point[], zone: Zone): number {
    return pieces.reduce(
        (sum, piece, index) => sum + overlap(zoneOf(piece, offsets[index] ?? { x: 0, y: 0 }), zone),
        0
    )
}

// How much the pyramids cover one another and `clear`, and reach off the card.
function crowdingOf(
    card: Zone,
    pieces: readonly Footprint[],
    offsets: Point[],
    clear: Zone | undefined
): number {
    const boxes = pieces.map((piece, index) => zoneOf(piece, offsets[index] ?? { x: 0, y: 0 }))
    let crowding = 0
    boxes.forEach((box, index) => {
        crowding += areaOf(box) - overlap(box, card)
        if (clear) crowding += overlap(box, clear)
        for (const other of boxes.slice(index + 1)) crowding += overlap(box, other)
    })
    return crowding
}
