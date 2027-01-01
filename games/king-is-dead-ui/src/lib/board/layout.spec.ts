import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import {
    FACTIONS,
    factionOf,
    type FollowerId,
    FOLLOWERS_PER_FACTION,
    REGIONS
} from '@tabletop/king-is-dead'
import { musterPlaces, rowBox, rowsOf, SHIELD, SUPPLY, supplyPlaces } from './layout.js'

// So many of each faction.
const crowd = (...counts: number[]): FollowerId[] =>
    counts.flatMap((count, faction) =>
        Array.from({ length: count }, (_, index) => faction * FOLLOWERS_PER_FACTION + index)
    )

describe('a region’s followers', () => {
    it('stand in a row for each faction there, in the factions’ order', () => {
        for (const region of REGIONS) {
            const places = musterPlaces(region, crowd(3, 0, 2))
            expect(new Set([...places.values()].map(({ y }) => y)).size).toBe(2)
            expect(places.size).toBe(5)
        }
    })

    it('keep within their region however many come', () => {
        for (const region of REGIONS) {
            const ids = crowd(1, 14, 2)
            const box = rowBox(musterPlaces(region, ids), ids)
            const usual = rowBox(musterPlaces(region, crowd(1, 4, 2)), crowd(1, 4, 2))
            assertExists(box, 'Somebody stands there')
            assertExists(usual, 'Somebody stands there')
            expect(box.width).toBeLessThanOrEqual(180)
            expect(box.height).toBe(usual.height)
        }
    })

    it('show enough of each shield to count a handful', () => {
        const ids = crowd(4)
        const xs = [...musterPlaces(REGIONS[2], ids).values()].map(({ x }) => x)
        for (const [index, x] of xs.slice(1).entries()) {
            expect(x - (xs[index] ?? 0)).toBeGreaterThan(SHIELD.width * 0.7)
        }
    })
})

it('the supply keeps clear of its counts with every follower in it', () => {
    const ids = crowd(18, 18, 18)
    const places = supplyPlaces(ids)
    expect(Math.max(...[...places.values()].map(({ x }) => x + SHIELD.width / 2))).toBeLessThan(
        SUPPLY.count - 20
    )
    expect(rowsOf(ids).map(({ faction }) => faction)).toEqual([...FACTIONS])
    expect(ids.every((id) => places.has(id) && factionOf(id) !== undefined)).toBe(true)
})
