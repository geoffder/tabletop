import * as Type from 'typebox'
import { Color, Hydratable, Visibility } from '@tabletop/common'
import type { PyramidStock } from './pyramids.js'
import { takeCards } from './piles.js'

// The fields every colour at the table has: its player, its colour and its hand, which only
// its player sees, at most `handLimit` cards where the title never lets a hand grow past it.
// Titles spread these into their own colour schema.
export function factionFields(stock: PyramidStock, cardId: Type.TInteger, handLimit?: number) {
    const most = handLimit === undefined ? {} : { maxItems: handLimit }
    return {
        id: stock.factionId,
        playerId: Type.String(),
        color: Type.Enum(Color),
        hand: Visibility.protect(Type.Array(cardId, most), { policy: Visibility.Policy.Owner }),
        handCount: Type.Integer({
            minimum: 0,
            ...(handLimit === undefined ? {} : { maximum: handLimit })
        })
    }
}

export abstract class HydratedCardFaction<S extends Type.TSchema> extends Hydratable<S> {
    declare id: number
    declare playerId: string
    declare color: Color
    // Missing where another player's view leaves it out.
    declare hand?: number[]
    declare handCount: number

    knownHand(): number[] {
        const hand = this.hand
        if (hand === undefined) throw Error(`The hand of colour ${this.id} is hidden`)
        return hand
    }

    holds(cardId: number): boolean {
        return this.knownHand().includes(cardId)
    }

    takeFromHand(cardIds: readonly number[]) {
        const hand = this.knownHand()
        takeCards(hand, cardIds)
        this.handCount = hand.length
    }

    addToHand(cardIds: readonly number[]) {
        const hand = this.knownHand()
        hand.push(...cardIds)
        this.handCount = hand.length
    }

    // Empties the hand, returning what it held.
    emptyHand(): number[] {
        const cards = this.knownHand().splice(0)
        this.handCount = 0
        return cards
    }

    // How many more cards fit under a hand limit.
    room(limit: number): number {
        return Math.max(0, limit - this.handCount)
    }
}
