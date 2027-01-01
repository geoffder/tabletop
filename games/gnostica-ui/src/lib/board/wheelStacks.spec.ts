import { describe, expect, it } from 'vitest'
import { wheelSpots, type Arrival } from './wheelStacks.js'

const LEO = 5
const VIRGO = 6

function spotsAfter(arrivals: Arrival[]) {
    const present = new Map<number, number>()
    for (const { factionId, segment } of arrivals) present.set(factionId, segment)
    return wheelSpots(arrivals, present)
}

const onLeo = (...factionIds: number[]) =>
    factionIds.map((factionId) => ({ factionId, segment: LEO }))

describe('the zodiac pyramids on a Star Wheel sign', () => {
    it('fills the three places in order', () => {
        const three = spotsAfter(onLeo(1, 2, 3))
        expect(three.get(1)).toEqual({ segment: LEO, place: 0, level: 0 })
        expect(three.get(2)).toEqual({ segment: LEO, place: 1, level: 0 })
        expect(three.get(3)).toEqual({ segment: LEO, place: 2, level: 0 })
    })

    it('puts a fourth under the first, which stands on it, and so on to six', () => {
        const four = spotsAfter(onLeo(1, 2, 3, 4))
        expect(four.get(4)).toEqual({ segment: LEO, place: 0, level: 0 })
        expect(four.get(1)).toEqual({ segment: LEO, place: 0, level: 1 })
        const six = spotsAfter(onLeo(1, 2, 3, 4, 5, 6))
        expect(six.get(5)).toMatchObject({ place: 1, level: 0 })
        expect(six.get(2)).toMatchObject({ place: 1, level: 1 })
        expect(six.get(6)).toMatchObject({ place: 2, level: 0 })
        expect(six.get(3)).toMatchObject({ place: 2, level: 1 })
    })

    it('lets those above down when one leaves, and fills an empty place from a stack', () => {
        const top = spotsAfter([...onLeo(1, 2, 3, 4), { factionId: 1, segment: VIRGO }])
        expect(top.get(4)).toMatchObject({ place: 0, level: 0 })
        const bottom = spotsAfter([...onLeo(1, 2, 3, 4), { factionId: 4, segment: VIRGO }])
        expect(bottom.get(1)).toMatchObject({ place: 0, level: 0 })
        const beside = spotsAfter([...onLeo(1, 2, 3, 4), { factionId: 2, segment: VIRGO }])
        expect(beside.get(1)).toMatchObject({ place: 1, level: 0 })
        expect(beside.get(4)).toMatchObject({ place: 0, level: 0 })
    })

    it('keeps every pyramid when one of six leaves, with no place left empty', () => {
        const five = spotsAfter([...onLeo(1, 2, 3, 4, 5, 6), { factionId: 1, segment: VIRGO }])
        expect([...five.keys()].toSorted()).toEqual([1, 2, 3, 4, 5, 6])
        expect(five.get(4)).toMatchObject({ segment: LEO, place: 0, level: 0 })
        expect(five.get(2)).toMatchObject({ segment: LEO, place: 1, level: 1 })
        expect(five.get(3)).toMatchObject({ segment: LEO, place: 2, level: 1 })
    })

    it('places pyramids no move put there first, and follows the state over the moves', () => {
        const spots = wheelSpots(
            [{ factionId: 2, segment: LEO }],
            new Map([
                [1, LEO],
                [2, LEO],
                [3, VIRGO]
            ])
        )
        expect(spots.get(1)).toMatchObject({ segment: LEO, place: 0 })
        expect(spots.get(2)).toMatchObject({ segment: LEO, place: 1 })
        expect(spots.get(3)).toMatchObject({ segment: VIRGO, place: 0 })
        expect(wheelSpots([{ factionId: 1, segment: LEO }], new Map()).size).toBe(0)
    })
})
