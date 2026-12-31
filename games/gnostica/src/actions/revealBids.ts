import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { openBids } from '@tabletop/card-territory'
import { ActionType } from '../definition/actions.js'
import { bidOutcome } from '../model/bidding.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'

export type RevealBidsMetadata = Type.Static<typeof RevealBidsMetadata>
export const RevealBidsMetadata = Type.Object({
    bids: Type.Array(Type.Object({ factionId: FactionId, cardId: CardId })),
    tie: Type.Boolean(),
    // The new seating, best bid first, when the bidding was decided.
    seats: Type.Optional(Type.Array(FactionId)),
    // The bids tied with a hand left empty, so nobody can bid again: the game ends, all losing.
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
        const opened = openBids(state.seats.map((factionId) => state.faction(factionId)))
        const bids = opened.bids.map(({ bidder, cardId }) => ({ factionId: bidder.id, cardId }))
        state.bidPool.push(...bids.map((bid) => bid.cardId))
        const outcome = bidOutcome(
            bids.map((bid) => ({ ...bid, team: state.faction(bid.factionId).team })),
            state.seats,
            state.teamed
        )
        this.metadata = {
            bids,
            tie: outcome.tie,
            ...(outcome.tie ? {} : { seats: outcome.seats })
        }
        if (!outcome.tie) state.reseat(outcome.seats)
    }
}
