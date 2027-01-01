import type { Point } from '@tabletop/common'
import {
    type Faction,
    FACTIONS,
    factionOf,
    type FollowerId,
    type Region,
    REGIONS
} from '@tabletop/king-is-dead'
import type { Arrangement } from '$lib/model/session.svelte.js'

export const BOARD = { width: 920, height: 1000 }

// What a follower takes up at its full size, and the room it is given: beside another of its own
// faction, beside another faction, and between lines.
export const PIECE = { width: 40, height: 48 }
const GAP = { near: 5, apart: 14, line: 8 }
const LARGEST = 1.12

export type Ground = {
    // The seal with its place in the order, which its name follows.
    seal: Point
    // Where its followers stand: the middle of it and its extent.
    muster: Point
    width: number
    height: number
}

export const GROUNDS: Record<Region, Ground> = {
    moray: { seal: { x: 258, y: 72 }, muster: { x: 335, y: 160 }, width: 200, height: 112 },
    strathclyde: { seal: { x: 362, y: 264 }, muster: { x: 452, y: 342 }, width: 250, height: 104 },
    lancaster: { seal: { x: 379, y: 452 }, muster: { x: 462, y: 554 }, width: 124, height: 112 },
    northumbria: { seal: { x: 527, y: 444 }, muster: { x: 630, y: 526 }, width: 170, height: 112 },
    gwynedd: { seal: { x: 250, y: 656 }, muster: { x: 336, y: 742 }, width: 138, height: 116 },
    warwick: { seal: { x: 436, y: 664 }, muster: { x: 524, y: 736 }, width: 178, height: 104 },
    essex: { seal: { x: 708, y: 682 }, muster: { x: 718, y: 770 }, width: 172, height: 116 },
    devon: { seal: { x: 316, y: 930 }, muster: { x: 488, y: 873 }, width: 190, height: 100 }
}

// Names are drawn in the lettering's size times this, so far from the middle of the seal.
export const NAME_SCALE = 0.84
const NAME_AFTER = 27

// The middle of a region's name, in a width of its own; over the seal's place once that is gone.
export function namePlace(region: Region, width: number, decided: boolean): Point {
    const { seal } = GROUNDS[region]
    const across = (width * NAME_SCALE) / 2
    return { x: seal.x + across + (decided ? -6 : NAME_AFTER), y: seal.y + 1 }
}

// The supply on its sheet: a pile for each faction, with its count beneath.
export const SUPPLY = { name: { x: 770, y: 55.5 }, pile: 113.5, count: 154.5, first: 690, step: 80 }
// Where the French wait to cross, the first at the back.
export const LANDINGS: readonly Point[] = [
    { x: 892, y: 934 },
    { x: 836, y: 958 },
    { x: 780, y: 980 }
]

export const ORDER = { x: 62, top: 20, step: 120.5, width: 104, height: 114 }

export function orderPlace(slot: number): Point {
    return { x: ORDER.x, y: ORDER.top + ORDER.step * slot + ORDER.height / 2 }
}

// Where a follower stands, and how large it is drawn against its full size. One under others in a
// pile casts no shadow of its own.
export type Stand = Point & { size: number; under?: boolean }
export type Places = ReadonlyMap<FollowerId, Stand>

type Group = { faction: Faction; ids: FollowerId[] }

// The followers of each faction there, the strongest faction first.
export function groupsOf(ids: readonly FollowerId[]): Group[] {
    return FACTIONS.map((faction) => ({
        faction,
        ids: ids.filter((id) => factionOf(id) === faction)
    }))
        .filter((each) => each.ids.length > 0)
        .toSorted((a, b) => b.ids.length - a.ids.length)
}

// Groups kept in their order and set out in lines: several on one line, or one over several.
type Line = readonly (readonly FollowerId[])[]

function lineWidth(line: Line): number {
    const pieces = line.reduce((sum, ids) => sum + ids.length, 0)
    const near = pieces - line.length
    return pieces * PIECE.width + near * GAP.near + (line.length - 1) * GAP.apart
}

function folded(ids: readonly FollowerId[], lines: number): Line[] {
    const long = Math.ceil(ids.length / lines)
    return Array.from({ length: lines }, (_, line) => ids.slice(line * long, (line + 1) * long))
        .filter((each) => each.length > 0)
        .map((each) => [each])
}

function waysToLine(groups: readonly Group[]): Line[][] {
    if (groups.length === 0) return [[]]
    return groups.flatMap((_, index) => {
        const together = groups.slice(0, index + 1).map(({ ids }) => ids)
        const [first] = together
        const starts: Line[][] =
            index === 0 && first
                ? Array.from({ length: Math.min(6, first.length) }, (__, more) =>
                      folded(first, more + 1)
                  )
                : [[together]]
        const rests = waysToLine(groups.slice(index + 1))
        return starts.flatMap((start) => rests.map((rest) => [...start, ...rest]))
    })
}

// The strongest faction in two even lines with the others beside it, one over the other or, if only
// one is there, in two lines of its own.
function sideBySide([first, second, third]: readonly Group[]): Line[][] {
    if (first === undefined || second === undefined || first.ids.length % 2 > 0) return []
    const half = (ids: FollowerId[]) => [ids.slice(0, ids.length / 2), ids.slice(ids.length / 2)]
    const beside = third ? [second.ids, third.ids] : half(second.ids)
    if (beside[0]?.length !== beside[1]?.length) return []
    return [half(first.ids).map((ids, line) => [ids, beside[line] ?? []])]
}

// How large followers set out this way can be drawn in so much room.
function sizeIn(lines: readonly Line[], width: number, height: number): number {
    const high = lines.length * PIECE.height + (lines.length - 1) * GAP.line
    return Math.min(LARGEST, width / Math.max(...lines.map(lineWidth)), height / high)
}

// A region's followers: never one over another, factions apart, and set out in whichever lines let
// them be drawn largest.
export function musterPlaces(region: Region, ids: readonly FollowerId[]): Places {
    const { muster, width, height } = GROUNDS[region]
    if (ids.length === 0) return new Map()
    const groups = groupsOf(ids)
    const ways = [...waysToLine(groups), ...sideBySide(groups)].map((lines) => ({
        lines,
        size: sizeIn(lines, width, height)
    }))
    const { lines, size } = ways.reduce((best, way) =>
        way.size > best.size + 0.001 ||
        (way.size > best.size - 0.001 && way.lines.length < best.lines.length)
            ? way
            : best
    )
    const step = (PIECE.height + GAP.line) * size
    return new Map(
        lines.flatMap((line, row) => {
            const y = muster.y + (row - (lines.length - 1) / 2) * step
            let x = muster.x - (lineWidth(line) * size) / 2
            return line.flatMap((together) => {
                const stands = together.map((id, index): [FollowerId, Stand] => [
                    id,
                    { x: x + (PIECE.width / 2 + index * (PIECE.width + GAP.near)) * size, y, size }
                ])
                x += (together.length * (PIECE.width + GAP.near) - GAP.near + GAP.apart) * size
                return stands
            })
        })
    )
}

export function supplyPile(faction: Faction): Point {
    return { x: SUPPLY.first + SUPPLY.step * FACTIONS.indexOf(faction), y: SUPPLY.pile }
}

// Each faction's pile shows the last few of it, the last in front.
export function supplyPlaces(ids: readonly FollowerId[]): Places {
    return new Map(
        FACTIONS.flatMap((faction) => {
            const pile = ids.filter((id) => factionOf(id) === faction).toSorted((a, b) => a - b)
            const { x, y } = supplyPile(faction)
            return pile.map((id, index): [FollowerId, Stand] => {
                const behind = Math.min(2, pile.length - 1 - index)
                return [
                    id,
                    { x, y: y - behind * 5, size: LARGEST, ...(index > 0 && { under: true }) }
                ]
            })
        })
    )
}

// Where everyone on the map and in the supply stands.
export function placesOf({ followers, supply }: Pick<Arrangement, 'followers' | 'supply'>): Places {
    return new Map([
        ...supplyPlaces(supply),
        ...REGIONS.flatMap((region) => [...musterPlaces(region, followers[region])])
    ])
}

export type Box = { x: number; y: number; width: number; height: number }

// What these followers cover together.
export function boxOf(places: Places, ids: readonly FollowerId[]): Box | undefined {
    const stands = ids.flatMap((id) => places.get(id) ?? [])
    if (stands.length === 0) return undefined
    const left = Math.min(...stands.map(({ x, size }) => x - (PIECE.width / 2) * size))
    const right = Math.max(...stands.map(({ x, size }) => x + (PIECE.width / 2) * size))
    const top = Math.min(...stands.map(({ y, size }) => y - (PIECE.height / 2) * size))
    const bottom = Math.max(...stands.map(({ y, size }) => y + (PIECE.height / 2) * size))
    return { x: left, y: top, width: right - left, height: bottom - top }
}

// Boxes grown into the room round them for a finger, each as far as halfway to the next.
export function grown(boxes: readonly Box[], reach: number): Box[] {
    return boxes.map((box) => {
        const edges = {
            left: box.x - reach,
            right: box.x + box.width + reach,
            top: box.y - reach,
            bottom: box.y + box.height + reach
        }
        for (const other of boxes) {
            if (other === box) continue
            const level = other.y < box.y + box.height && box.y < other.y + other.height
            if (level && other.x >= box.x + box.width) {
                edges.right = Math.min(edges.right, (box.x + box.width + other.x) / 2)
            } else if (level) {
                edges.left = Math.max(edges.left, (other.x + other.width + box.x) / 2)
            } else if (other.y >= box.y + box.height) {
                edges.bottom = Math.min(edges.bottom, (box.y + box.height + other.y) / 2)
            } else {
                edges.top = Math.max(edges.top, (other.y + other.height + box.y) / 2)
            }
        }
        const { left, right, top, bottom } = edges
        return { x: left, y: top, width: right - left, height: bottom - top }
    })
}
