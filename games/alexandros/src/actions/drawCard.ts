import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, Visibility } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

export type DrawCardMetadata = Type.Static<typeof DrawCardMetadata>
export const DrawCardMetadata = Type.Object({
    drawn: Visibility.protect(CardId, { policy: Visibility.Policy.Actor })
})

// The top card of the deck. It is seen as it is drawn, so Undo cannot take it back.
export type DrawCard = Type.Static<typeof DrawCard>
export const DrawCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DrawCard),
            playerId: Type.String(),
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(DrawCardMetadata)
        })
    ])
)

export const DrawCardValidator = Compile(DrawCard)

export function isDrawCard(action?: GameAction): action is DrawCard {
    return action?.type === ActionType.DrawCard
}

export class HydratedDrawCard extends HydratableAction<typeof DrawCard> implements DrawCard {
    declare type: ActionType.DrawCard
    declare playerId: string
    declare revealsInfo: true
    declare metadata?: DrawCardMetadata

    constructor(data: DrawCard) {
        super(data, DrawCardValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return state.drawableCount() > 0
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid DrawCard action')
        const drawn = state.drawCard()
        state.getPlayerState(this.playerId).addToHand([drawn])
        this.metadata = { drawn }
    }
}
