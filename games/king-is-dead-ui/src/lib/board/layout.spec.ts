import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import {
    FACTIONS,
    factionOf,
    type FollowerId,
    FOLLOWERS_PER_FACTION,
    REGIONS
} from '@tabletop/king-is-dead'
import {
    boxOf,
    GROUNDS,
    groupsOf,
    grown,
    musterPlaces,
    PIECE,
    placesOf,
    supplyPlaces
} from './layout.js'

// So many of each faction.
const crowd = (...counts: number[]): FollowerId[] =>
    counts.flatMap((count, faction) =>
        Array.from({ length: count }, (_, index) => faction * FOLLOWERS_PER_FACTION + index)
    )

const upTo = (most: number) => Array.from({ length: most + 1 }, (_, count) => count)
const CROWDS = upTo(5).flatMap((a) => upTo(5).flatMap((b) => upTo(5).map((c) => [a, b, c])))

describe('a region’s followers', () => {
    it('never stand over one another or outside their room, whoever comes', () => {
        for (const region of REGIONS) {
            const { muster, width, height } = GROUNDS[region]
            for (const counts of [...CROWDS, [1, 14, 2], [9, 9, 9]]) {
                const ids = crowd(...counts)
                const places = musterPlaces(region, ids)
                expect(places.size).toBe(ids.length)
                const box = boxOf(places, ids)
                if (box === undefined) continue
                expect(box.width).toBeLessThanOrEqual(width + 0.01)
                expect(box.height).toBeLessThanOrEqual(height + 0.01)
                expect(box.x).toBeGreaterThanOrEqual(muster.x - width / 2 - 0.01)
                const stands = [...places.values()]
                for (const [index, a] of stands.entries()) {
                    for (const b of stands.slice(index + 1)) {
                        const apart =
                            Math.abs(a.x - b.x) > PIECE.width * a.size ||
                            Math.abs(a.y - b.y) > PIECE.height * a.size
                        expect(apart).toBe(true)
                    }
                }
            }
        }
    })

    it('are drawn close to full size in any crowd a game often sees', () => {
        for (const region of REGIONS) {
            for (const counts of CROWDS.filter((each) => each[0] + each[1] + each[2] <= 6)) {
                for (const { size } of musterPlaces(region, crowd(...counts)).values()) {
                    expect(size).toBeGreaterThan(0.69)
                }
            }
        }
    })

    it('stand with the strongest faction first', () => {
        const places = musterPlaces(REGIONS[2], crowd(1, 4, 1))
        const [first] = groupsOf(crowd(1, 4, 1))
        assertExists(first, 'Somebody stands there')
        expect(first.faction).toBe(FACTIONS[1])
        const ys = first.ids.map((id) => places.get(id)?.y ?? NaN)
        expect(Math.max(...ys)).toBeLessThanOrEqual(
            Math.min(...[...places.values()].map(({ y }) => y)) + 60
        )
    })
})

it('a finger has the room round a group, up to halfway to the next', () => {
    const boxes = [
        { x: 0, y: 0, width: 40, height: 40 },
        { x: 60, y: 0, width: 40, height: 40 },
        { x: 20, y: 50, width: 40, height: 40 }
    ]
    expect(grown(boxes, 20)).toEqual([
        { x: -20, y: -20, width: 70, height: 65 },
        { x: 50, y: -20, width: 70, height: 65 },
        { x: 0, y: 45, width: 80, height: 65 }
    ])
})

it('the supply is a pile for each faction', () => {
    const ids = crowd(18, 3, 1)
    const places = supplyPlaces(ids)
    expect(new Set([...places.values()].map(({ x }) => x)).size).toBe(3)
    const shaded = ids.filter((id) => !places.get(id)?.under)
    expect(new Set(shaded.map(factionOf)).size).toBe(3)
    expect(shaded).toHaveLength(3)
    const followers = Object.fromEntries(REGIONS.map((region) => [region, []])) as never
    expect(placesOf({ followers, supply: ids }).size).toBe(ids.length)
})
