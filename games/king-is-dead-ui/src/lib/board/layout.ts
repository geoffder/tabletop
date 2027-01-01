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

// A follower's shield.
export const SHIELD = { width: 36, height: 42 }
const ROW_STEP = 38
// How much of a shield shows beside the next, with room for them all.
const LOOSE = 29

export type Ground = {
    // The seal with its place in the order, which its name follows.
    seal: Point
    // Where its followers gather, and how wide they may stand.
    muster: Point
    width: number
}

export const GROUNDS: Record<Region, Ground> = {
    moray: {
        seal: { x: 258, y: 72 },
        muster: { x: 352, y: 162 },
        width: 170
    },
    strathclyde: {
        seal: { x: 362, y: 268 },
        muster: { x: 448, y: 344 },
        width: 180
    },
    lancaster: {
        seal: { x: 379, y: 452 },
        muster: { x: 456, y: 538 },
        width: 126
    },
    northumbria: {
        seal: { x: 525, y: 432 },
        muster: { x: 624, y: 522 },
        width: 170
    },
    gwynedd: {
        seal: { x: 250, y: 656 },
        muster: { x: 338, y: 744 },
        width: 130
    },
    warwick: {
        seal: { x: 436, y: 664 },
        muster: { x: 518, y: 739 },
        width: 150
    },
    essex: {
        seal: { x: 708, y: 682 },
        muster: { x: 714, y: 782 },
        width: 140
    },
    devon: {
        seal: { x: 316, y: 930 },
        muster: { x: 516, y: 877 },
        width: 170
    }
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

export const SUPPLY = { middle: { x: 770, y: 153 }, left: 668, width: 176, count: 878 }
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

// Followers of one faction side by side, drawn closer together the more there are.
function row(ids: readonly FollowerId[], middle: Point, width: number): [FollowerId, Point][] {
    const step = ids.length < 2 ? 0 : Math.min(LOOSE, (width - SHIELD.width) / (ids.length - 1))
    const left = middle.x - (step * (ids.length - 1)) / 2
    return ids.map((id, index) => [id, { x: left + step * index, y: middle.y }])
}

export function rowsOf(ids: readonly FollowerId[]): { faction: Faction; ids: FollowerId[] }[] {
    return FACTIONS.map((faction) => ({
        faction,
        ids: ids.filter((id) => factionOf(id) === faction)
    })).filter((each) => each.ids.length > 0)
}

// A region's followers in a row for each faction there, in the factions' order.
export function musterPlaces(
    region: Region,
    ids: readonly FollowerId[]
): ReadonlyMap<FollowerId, Point> {
    const { muster, width } = GROUNDS[region]
    const rows = rowsOf(ids)
    const top = muster.y - ((rows.length - 1) * ROW_STEP) / 2
    return new Map(
        rows.flatMap(({ ids: together }, index) =>
            row(together, { x: muster.x, y: top + index * ROW_STEP }, width)
        )
    )
}

export function supplyRow(faction: Faction): Point {
    const { middle } = SUPPLY
    return { x: SUPPLY.left, y: middle.y + (FACTIONS.indexOf(faction) - 1) * 55 }
}

// The supply keeps a row for each faction, whoever is in it.
export function supplyPlaces(ids: readonly FollowerId[]): ReadonlyMap<FollowerId, Point> {
    return new Map(
        FACTIONS.flatMap((faction) => {
            const together = ids.filter((id) => factionOf(id) === faction).toSorted((a, b) => a - b)
            const { x, y } = supplyRow(faction)
            const step =
                together.length < 2
                    ? 0
                    : Math.min(LOOSE, (SUPPLY.width - SHIELD.width) / (together.length - 1))
            return together.map((id, index): [FollowerId, Point] => [
                id,
                { x: x + SHIELD.width / 2 + step * index, y }
            ])
        })
    )
}

export type Places = ReadonlyMap<FollowerId, Point>

// Where everyone on the map and in the supply stands.
export function placesOf({ followers, supply }: Pick<Arrangement, 'followers' | 'supply'>): Places {
    return new Map([
        ...supplyPlaces(supply),
        ...REGIONS.flatMap((region) => [...musterPlaces(region, followers[region])])
    ])
}

export type Box = { x: number; y: number; width: number; height: number }

// What one faction's row in a region covers.
export function rowBox(places: Places, ids: readonly FollowerId[]): Box | undefined {
    const points = ids.flatMap((id) => places.get(id) ?? [])
    if (points.length === 0) return undefined
    const xs = points.map(({ x }) => x)
    const ys = points.map(({ y }) => y)
    const left = Math.min(...xs) - SHIELD.width / 2
    const top = Math.min(...ys) - SHIELD.height / 2
    return {
        x: left,
        y: top,
        width: Math.max(...xs) + SHIELD.width / 2 - left,
        height: Math.max(...ys) + SHIELD.height / 2 - top
    }
}
