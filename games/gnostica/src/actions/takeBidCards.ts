import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId, HAND_LIMIT } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

// Bid cards taken back into the hand, up to six, in reverse turn order.
export type TakeBidCards = Type.Static<typeof TakeBidCards>
export const TakeBidCards = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.TakeBidCards),
            playerId: Type.String(),
            factionId: FactionId,
            cardIds: Type.Array(CardId, { maxItems: HAND_LIMIT })
        })
    ])
)

export const TakeBidCardsValidator = Compile(TakeBidCards)

export function isTakeBidCards(action?: GameAction): action is TakeBidCards {
    return action?.type === ActionType.TakeBidCards
}

export class HydratedTakeBidCards
    extends HydratableAction<typeof TakeBidCards>
    implements TakeBidCards
{
    declare type: ActionType.TakeBidCards
    declare playerId: string
    declare factionId: number
    declare cardIds: number[]

    constructor(data: TakeBidCards) {
        super(data, TakeBidCardsValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        if (this.cardIds.length !== state.faction(this.factionId).room()) return false
        const pool = [...state.bidPool]
        return this.cardIds.every((cardId) => {
            const index = pool.indexOf(cardId)
            if (index < 0) return false
            pool.splice(index, 1)
            return true
        })
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid TakeBidCards action')
        for (const cardId of this.cardIds) state.bidPool.splice(state.bidPool.indexOf(cardId), 1)
        state.faction(this.factionId).addToHand(this.cardIds)
    }
}
