import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction, pickRandom } from '@tabletop/common'
import { strongestBidders } from '@tabletop/card-territory'
import { ActionType } from '../definition/actions.js'
import { FactionId, PieceId } from '../model/board.js'
import { CardId, rankOf } from '../model/cards.js'
import type { HydratedZarkCityGameState } from '../model/gameState.js'
import { biddable } from './bid.js'

export type ShownBid = Type.Static<typeof ShownBid>
export const ShownBid = Type.Object({ factionId: FactionId, cardId: CardId })

export type RevealBidsMetadata = Type.Static<typeof RevealBidsMetadata>
export const RevealBidsMetadata = Type.Object({
    bids: Type.Array(ShownBid),
    // The tied colours to choose again.
    again: Type.Optional(Type.Array(FactionId)),
    firstId: Type.Optional(FactionId),
    // The first colour's starting card, laid at once, and its small pyramid.
    pieceId: Type.Optional(PieceId),
    // Chosen at random among tied colours with no other number card to show.
    random: Type.Optional(Type.Literal(true))
})

// The chosen cards are shown. The highest number goes first and lays its card in the middle of
// the table with a small pyramid on it. Tied colours choose again from the number cards they
// have not shown; one with none left drops out of the tie.
export type RevealBids = Type.Static<typeof RevealBids>
export const RevealBids = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.RevealBids),
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(RevealBidsMetadata)
        })
    ])
)

export const RevealBidsValidator = Compile(RevealBids)

export function isRevealBids(action?: GameAction): action is RevealBids {
    return action?.type === ActionType.RevealBids
}

export class HydratedRevealBids extends HydratableAction<typeof RevealBids> implements RevealBids {
    declare type: ActionType.RevealBids
    declare revealsInfo: true
    declare metadata?: RevealBidsMetadata

    constructor(data: RevealBids) {
        super(data, RevealBidsValidator)
    }

    apply(state: HydratedZarkCityGameState) {
        const bids = state.seats
            .filter((factionId) => state.bidders.includes(factionId))
            .map((factionId) => {
                const faction = state.faction(factionId)
                const cardId = faction.bid
                assertExists(cardId, `Colour ${factionId} chose a card`)
                faction.bid = undefined
                faction.hasBid = undefined
                faction.shown.push(cardId)
                return { factionId, cardId }
            })
        const metadata: RevealBidsMetadata = { bids }
        this.metadata = metadata
        const tied = strongestBidders(bids, (bid) => rankOf(bid.cardId)).map((bid) => bid.factionId)
        const able = tied.filter((factionId) => biddable(state.faction(factionId)).length > 0)
        let firstId: number | undefined
        if (tied.length === 1) firstId = tied[0]
        else if (able.length === 1) firstId = able[0]
        else if (able.length === 0) {
            firstId = pickRandom(tied, state.getPublicPrng().random)
            metadata.random = true
        }
        if (firstId === undefined) {
            state.bidders = able
            metadata.again = able
            return
        }
        state.bidders = []
        metadata.firstId = firstId
        const seats = state.seats
        const index = seats.indexOf(firstId)
        state.toPlace = [...seats.slice(index + 1), ...seats.slice(0, index)]
        state.turnManager.newFirstPlayer(state.faction(firstId).playerId)
        const starter = state.faction(firstId).starter
        assertExists(starter, 'The first colour showed a card')
        metadata.pieceId = state.settle(firstId, starter, { x: 0, y: 0 })
    }
}
