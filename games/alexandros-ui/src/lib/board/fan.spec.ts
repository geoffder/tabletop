import { describe, expect, it } from 'vitest'
import { ALL_CARDS, emblemOf } from '@tabletop/alexandros'
import { CARD_TALLNESS, fanOf, inHandOrder } from './fan.js'

// Every seventh card, so a hand runs through all the emblems before it repeats one.
const hand = (size: number) =>
    inHandOrder(Array.from({ length: size }, (_, index) => (index * 7) % ALL_CARDS.length))

describe('a fanned hand', () => {
    it('stays within its tray, however many cards are held', () => {
        for (const [width, card] of [
            [300, 58],
            [205, 46],
            [140, 38]
        ] as const) {
            for (let size = 1; size <= 30; size++) {
                for (const { x, turn } of fanOf(hand(size), width, card)) {
                    const angle = (Math.abs(turn) * Math.PI) / 180
                    const reach =
                        (card * Math.cos(angle) + card * CARD_TALLNESS * Math.sin(angle)) / 2
                    expect(x - reach).toBeGreaterThanOrEqual(-0.01)
                    expect(x + reach).toBeLessThanOrEqual(width + 0.01)
                }
            }
        }
    })

    it('bunches each emblem, and shows more of a card beside another emblem', () => {
        const places = fanOf(hand(12), 300, 58)
        const gaps = places.slice(1).map((place, index) => {
            const before = places[index]!
            return {
                same: emblemOf(before.cardId) === emblemOf(place.cardId),
                gap: place.x - before.x
            }
        })
        const within = gaps.filter(({ same }) => same).map(({ gap }) => gap)
        const between = gaps.filter(({ same }) => !same).map(({ gap }) => gap)
        expect(between).toHaveLength(4)
        expect(Math.min(...between)).toBeGreaterThan(Math.max(...within))
    })

    it('holds a single card upright in the middle', () => {
        expect(fanOf([3], 200, 50)).toEqual([{ cardId: 3, x: 100, y: 0, turn: 0 }])
    })
})
