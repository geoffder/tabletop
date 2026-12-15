import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, Visibility } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'

// A card laid face down for first place; nobody else sees it until every colour has bid.
export type Bid = Type.Static<typeof Bid>
export const Bid = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Bid),
            playerId: Type.String(),
            factionId: FactionId,
            cardId: Visibility.protect(CardId, { policy: Visibility.Policy.Actor })
        })
    ])
)

export const BidValidator = Compile(Bid)

export function isBid(action?: GameAction): action is Bid {
    return action?.type === ActionType.Bid
}

export class HydratedBid extends HydratableAction<typeof Bid> implements Bid {
    declare type: ActionType.Bid
    declare playerId: string
    declare factionId: number
    declare cardId: number

    constructor(data: Bid) {
        super(data, BidValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        const faction = state.factions.find((candidate) => candidate.id === this.factionId)
        if (faction === undefined || faction.playerId !== this.playerId) return false
        return faction.hasBid !== true && faction.holds(this.cardId)
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid Bid action')
        const faction = state.faction(this.factionId)
        faction.takeFromHand([this.cardId])
        faction.bid = this.cardId
        faction.hasBid = true
    }
}
