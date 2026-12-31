import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

// A card lying face up. Its place stays empty until the turn ends.
export type TakeCard = Type.Static<typeof TakeCard>
export const TakeCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.TakeCard),
            playerId: Type.String(),
            cardId: CardId
        })
    ])
)

export const TakeCardValidator = Compile(TakeCard)

export function isTakeCard(action?: GameAction): action is TakeCard {
    return action?.type === ActionType.TakeCard
}

export class HydratedTakeCard extends HydratableAction<typeof TakeCard> implements TakeCard {
    declare type: ActionType.TakeCard
    declare playerId: string
    declare cardId: number

    constructor(data: TakeCard) {
        super(data, TakeCardValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return state.isFaceUp(this.cardId)
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid TakeCard action')
        state.takeFromMarket(this.cardId)
        state.getPlayerState(this.playerId).addToHand([this.cardId])
    }
}
