import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { bidOutcome } from '../model/bidding.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'

export type RevealedBid = Type.Static<typeof RevealedBid>
export const RevealedBid = Type.Object({ factionId: FactionId, cardId: CardId })

export type RevealBidsMetadata = Type.Static<typeof RevealBidsMetadata>
export const RevealBidsMetadata = Type.Object({
    bids: Type.Array(RevealedBid),
    tie: Type.Boolean(),
    // The new seating, best bid first, when the bidding was decided.
    seats: Type.Optional(Type.Array(FactionId)),
    // The bids tied with a hand left empty, so nobody can bid again: the game ends with no winner.
    exhausted: Type.Optional(Type.Boolean())
})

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

    apply(state: HydratedGnosticaGameState) {
        const bids = state.seats.map((factionId) => {
            const faction = state.faction(factionId)
            const cardId = faction.bid
            assertExists(cardId, `Colour ${factionId} has bid`)
            faction.bid = undefined
            faction.hasBid = undefined
            return { factionId, cardId, team: faction.team }
        })
        state.bidPool.push(...bids.map((bid) => bid.cardId))
        const teamed =
            new Set(state.factions.map((faction) => faction.team)).size < state.factions.length
        const outcome = bidOutcome(bids, state.seats, teamed)
        this.metadata = {
            bids: bids.map(({ factionId, cardId }) => ({ factionId, cardId })),
            tie: outcome.tie,
            ...(outcome.tie ? {} : { seats: outcome.seats })
        }
        if (!outcome.tie) state.seats = outcome.seats
    }
}
