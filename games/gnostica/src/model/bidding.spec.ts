import { describe, expect, it } from 'vitest'
import { bidOutcome } from './bidding.js'
import { KING, Major, minorCard, QUEEN, Suit } from './cards.js'

const bid = (factionId: number, cardId: number, team = factionId) => ({ factionId, cardId, team })

describe('bidding for first place', () => {
    it('ranks every major arcana above any minor, and the Fool lowest of the majors', () => {
        const outcome = bidOutcome(
            [
                bid(0, minorCard(Suit.Cups, KING)),
                bid(1, Major.Fool),
                bid(2, minorCard(Suit.Rods, 3))
            ],
            [0, 1, 2],
            false
        )
        expect(outcome).toEqual({ tie: false, seats: [1, 0, 2] })
    })

    it('ties only when the best bids are equal', () => {
        const kings = [bid(0, minorCard(Suit.Cups, KING)), bid(1, minorCard(Suit.Rods, KING))]
        expect(bidOutcome(kings, [0, 1], false)).toEqual({ tie: true })
        const losersTied = [
            bid(0, minorCard(Suit.Cups, 4)),
            bid(1, Major.Sun),
            bid(2, minorCard(Suit.Rods, 4)),
            bid(3, minorCard(Suit.Discs, 4))
        ]
        // A tie among losing bids goes to whoever sits first to the winner's left.
        expect(bidOutcome(losersTied, [0, 1, 2, 3], false)).toEqual({
            tie: false,
            seats: [1, 2, 3, 0]
        })
    })

    it('compares teams best card first and seats them alternately', () => {
        const bids = [
            bid(0, minorCard(Suit.Cups, QUEEN), 0),
            bid(1, minorCard(Suit.Rods, KING), 1),
            bid(2, Major.Death, 0),
            bid(3, minorCard(Suit.Discs, 2), 1)
        ]
        expect(bidOutcome(bids, [0, 1, 2, 3], true)).toEqual({ tie: false, seats: [2, 1, 0, 3] })
        const level = [
            bid(0, minorCard(Suit.Cups, KING), 0),
            bid(1, minorCard(Suit.Rods, KING), 1),
            bid(2, minorCard(Suit.Cups, 5), 0),
            bid(3, minorCard(Suit.Rods, 5), 1)
        ]
        expect(bidOutcome(level, [0, 1, 2, 3], true)).toEqual({ tie: true })
    })
})
