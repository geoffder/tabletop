import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedZarcanaGameState } from '../model/gameState.js'
import { FactionId } from '../model/board.js'
import { holdsAll } from '@tabletop/card-territory'
import { CardId, sameSuit } from '../model/cards.js'
import { isTurnFaction } from './acting.js'

// Two cards of one suit, or two trumps, discarded for one use of any suit's power.
export type DiscardForWild = Type.Static<typeof DiscardForWild>
export const DiscardForWild = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DiscardForWild),
            playerId: Type.String(),
            factionId: FactionId,
            cardIds: Type.Array(CardId, { minItems: 2, maxItems: 2 })
        })
    ])
)

export const DiscardForWildValidator = Compile(DiscardForWild)

export function isDiscardForWild(action?: GameAction): action is DiscardForWild {
    return action?.type === ActionType.DiscardForWild
}

export class HydratedDiscardForWild
    extends HydratableAction<typeof DiscardForWild>
    implements DiscardForWild
{
    declare type: ActionType.DiscardForWild
    declare playerId: string
    declare factionId: number
    declare cardIds: number[]

    constructor(data: DiscardForWild) {
        super(data, DiscardForWildValidator)
    }

    isValid(state: HydratedZarcanaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        const [first, second] = this.cardIds
        if (first === undefined || second === undefined || !sameSuit(first, second)) return false
        const faction = state.faction(this.factionId)
        return state.hasPyramids(this.factionId) && holdsAll(faction.knownHand(), this.cardIds)
    }

    apply(state: HydratedZarcanaGameState) {
        if (!this.isValid(state)) throw Error('Invalid DiscardForWild action')
        state.faction(this.factionId).takeFromHand(this.cardIds)
        state.discard.push(...this.cardIds)
        state.currentTurn().optionTaken = true
        const [first] = this.cardIds
        if (first === undefined) throw Error('Two cards were discarded')
        state.pushWild(first)
    }
}
