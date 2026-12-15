import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'

export type TurnOverCardMetadata = Type.Static<typeof TurnOverCardMetadata>
export const TurnOverCardMetadata = Type.Object({ cardId: Type.Optional(CardId) })

// The Fool turns over the top card of the draw pile, which is then played.
export type TurnOverCard = Type.Static<typeof TurnOverCard>
export const TurnOverCard = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.TurnOverCard),
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(TurnOverCardMetadata)
        })
    ])
)

export const TurnOverCardValidator = Compile(TurnOverCard)

export function isTurnOverCard(action?: GameAction): action is TurnOverCard {
    return action?.type === ActionType.TurnOverCard
}

export class HydratedTurnOverCard
    extends HydratableAction<typeof TurnOverCard>
    implements TurnOverCard
{
    declare type: ActionType.TurnOverCard
    declare revealsInfo: true
    declare metadata?: TurnOverCardMetadata

    constructor(data: TurnOverCard) {
        super(data, TurnOverCardValidator)
    }

    apply(state: HydratedGnosticaGameState) {
        const [cardId] = state.drawCards(1)
        state.advance(1)
        if (cardId === undefined) {
            this.metadata = {}
            return
        }
        state.discard.push(cardId)
        state.pushCard(cardId, true)
        this.metadata = { cardId }
    }
}
