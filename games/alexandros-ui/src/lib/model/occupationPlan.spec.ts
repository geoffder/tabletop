import { describe, expect, it } from 'vitest'
import {
    ALL_CARDS,
    type CardId,
    cardsOf,
    Emblem,
    emblemAt,
    emblemOf,
    type Garrison,
    LINES,
    type LineId,
    provincesWithin,
    type SpaceId
} from '@tabletop/alexandros'
import { assertExists } from '@tabletop/common'
import {
    anotherGuard,
    fewestGuards,
    planWith,
    pressedSpace,
    shortfall,
    spared
} from './occupationPlan.js'

const at = (x: number, y: number): SpaceId => y * 32 + x
// Five open spaces with a helmet at one end and a temple at the other.
const HELMET = at(0, 1)
const TEMPLE = at(6, 1)
const strip = Array.from({ length: 7 }, (_, x) => at(x, 1))
const walls = new Set<LineId>(
    LINES.filter(
        (line) =>
            line.spaces.length === 2 &&
            line.spaces.filter((space) => strip.includes(space)).length === 1
    ).map((line) => line.id)
)
const province = provincesWithin(walls).provinceOf(HELMET)
const rival: Garrison = { playerId: 'rival', guards: [{ id: 0, spaceId: TEMPLE }] }

function hand(...emblems: Emblem[]): CardId[] {
    const held: CardId[] = []
    for (const emblem of emblems) {
        const card = cardsOf(ALL_CARDS, emblem).find((candidate) => !held.includes(candidate))
        assertExists(card, 'A card is left')
        held.push(card)
    }
    return held
}
const means = (cards: CardId[], guards = 4) => ({ hand: cards, guards, playerCount: 3 })

describe('planning to occupy a province', () => {
    it('is a province of five open spaces and two emblems', () => {
        expect(province.value).toBe(5)
        expect(province.emblemSpaces).toEqual([HELMET, TEMPLE])
    })

    it('stands guards where cards are wanting', () => {
        expect(fewestGuards(province, undefined, hand(Emblem.Helmet))).toEqual([TEMPLE])
        expect(fewestGuards(province, undefined, hand())).toEqual([TEMPLE, HELMET])
    })

    it('with every card in hand, stands one guard where a card is left to levy with', () => {
        const cards = hand(Emblem.Temple, Emblem.Helmet, Emblem.Helmet)
        const guards = fewestGuards(province, undefined, cards)
        expect(guards).toEqual([HELMET])
        const plan = planWith(province, undefined, means(cards), guards)
        expect(plan?.cards.map(emblemOf)).toEqual([Emblem.Temple])
        expect(plan?.owed).toBe(0)
    })

    it('moves a lone guard to a space pressed, and posts another where it cannot be spared', () => {
        const both = means(hand(Emblem.Temple, Emblem.Helmet))
        expect(pressedSpace(province, undefined, both, [HELMET], TEMPLE)).toEqual([TEMPLE])
        const one = means(hand(Emblem.Helmet))
        expect(pressedSpace(province, undefined, one, [TEMPLE], HELMET)).toEqual([TEMPLE, HELMET])
        expect(pressedSpace(province, undefined, one, [TEMPLE, HELMET], HELMET)).toEqual([TEMPLE])
        expect(pressedSpace(province, undefined, one, [TEMPLE], TEMPLE)).toEqual([TEMPLE])
    })

    it('adds a guard only while one is left to post', () => {
        const cards = hand(Emblem.Temple, Emblem.Helmet)
        expect(anotherGuard(province, undefined, means(cards), [HELMET])).toEqual([HELMET, TEMPLE])
        expect(anotherGuard(province, undefined, means(cards, 1), [HELMET])).toBeUndefined()
    })

    it('pays two cards more to turn a guard out, and owes half of them all', () => {
        const cards = hand(Emblem.Temple, Emblem.Temple, Emblem.Temple, Emblem.Helmet)
        const guards = fewestGuards(province, rival, cards)
        const plan = planWith(province, rival, means(cards), guards)
        expect(plan?.cards).toHaveLength(3)
        expect(plan?.owed).toBe(2)
    })

    it('says what is wanting', () => {
        // No guard stands in for the two cards that turn the rival's out.
        const temple = hand(Emblem.Temple)
        expect(shortfall(province, rival, means(temple))).toEqual({
            cards: [Emblem.Temple],
            anyOf: undefined,
            noGuard: false,
            held: temple
        })
        expect(shortfall(province, undefined, means(temple, 0)).noGuard).toBe(true)
        expect(emblemAt(HELMET)).toBe(Emblem.Helmet)
    })

    it('leaves open which card is wanting where a guard could stand in for either', () => {
        const { cards, anyOf } = shortfall(province, undefined, means(hand(), 1))
        expect(cards).toEqual([])
        expect(anyOf).toEqual({ count: 1, emblems: [Emblem.Temple, Emblem.Helmet] })
    })

    it('counts towards a province no more cards than it takes', () => {
        const cards = hand(Emblem.Helmet, Emblem.Helmet, Emblem.Temple, Emblem.Lyre)
        const { held } = shortfall(province, rival, means(cards))
        expect(held.map(emblemOf).toSorted()).toEqual([Emblem.Helmet, Emblem.Temple])
    })

    it('spares a card where a guard could stand instead and the other be paid', () => {
        const both = means(hand(Emblem.Temple, Emblem.Helmet))
        const plan = planWith(province, undefined, both, [HELMET])
        assertExists(plan, 'Either card pays')
        expect([...spared(province, undefined, both, plan)]).toEqual([[Emblem.Temple, TEMPLE]])
        // With no helmet to pay, the guard cannot leave it.
        const one = means(hand(Emblem.Temple))
        const only = planWith(province, undefined, one, [HELMET])
        assertExists(only, 'The temple is paid')
        expect(spared(province, undefined, one, only).size).toBe(0)
    })
})
