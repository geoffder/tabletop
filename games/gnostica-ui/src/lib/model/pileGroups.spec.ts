import { describe, expect, it } from 'vitest'
import { KING, Major, minorCard, PowerKind, Suit } from '@tabletop/gnostica'
import { evenRows, pileGroups } from './pileGroups.js'

describe('pileGroups', () => {
    it('lays the majors out by number, then each suit ace to king, skipping empty suits', () => {
        const pile = [
            minorCard(Suit.Swords, KING),
            Major.Star,
            minorCard(Suit.Cups, 3),
            Major.Fool,
            minorCard(Suit.Swords, 1),
            minorCard(Suit.Rods, 10)
        ]
        expect(pileGroups(pile).map(({ key, power, cards }) => ({ key, power, cards }))).toEqual([
            { key: 'major', power: undefined, cards: [Major.Fool, Major.Star] },
            { key: Suit.Cups, power: PowerKind.Cup, cards: [minorCard(Suit.Cups, 3)] },
            { key: Suit.Rods, power: PowerKind.Rod, cards: [minorCard(Suit.Rods, 10)] },
            {
                key: Suit.Swords,
                power: PowerKind.Sword,
                cards: [minorCard(Suit.Swords, 1), minorCard(Suit.Swords, KING)]
            }
        ])
    })
})

describe('evenRows', () => {
    it('splits cards into rows as even as the most per row allows', () => {
        const cards = Array.from({ length: 14 }, (_, index) => index)
        expect(evenRows(cards, 13).map((row) => row.length)).toEqual([7, 7])
        expect(evenRows(cards.slice(0, 13), 13).map((row) => row.length)).toEqual([13])
        expect(evenRows(cards.slice(0, 11), 5).map((row) => row.length)).toEqual([4, 4, 3])
        expect(evenRows([], 5)).toEqual([])
    })
})
