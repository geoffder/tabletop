import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedZarcanaGameState } from '../model/gameState.js'
import { FactionId } from '../model/board.js'
import { Visibility } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { isTurnFaction } from './acting.js'

export const DRAW_OPTION = 3

export type DrawCardsMetadata = Type.Static<typeof DrawCardsMetadata>
export const DrawCardsMetadata = Type.Object({
    drawn: Visibility.protect(Type.Array(CardId), { policy: Visibility.Policy.Actor }),
    drawnCount: Type.Integer({ minimum: 0, maximum: DRAW_OPTION })
})

// The turn's option to draw up to three cards, without going past six in the hand. A draw must
// say it reveals information, so Undo cannot take back the cards seen.
export type DrawCards = Type.Static<typeof DrawCards>
export const DrawCards = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DrawCards),
            playerId: Type.String(),
            factionId: FactionId,
            count: Type.Integer({ minimum: 1, maximum: DRAW_OPTION }),
            metadata: Type.Optional(DrawCardsMetadata)
        })
    ])
)

export const DrawCardsValidator = Compile(DrawCards)

export function isDrawCards(action?: GameAction): action is DrawCards {
    return action?.type === ActionType.DrawCards
}

export class HydratedDrawCards extends HydratableAction<typeof DrawCards> implements DrawCards {
    declare type: ActionType.DrawCards
    declare playerId: string
    declare factionId: number
    declare count: number
    declare metadata?: DrawCardsMetadata

    constructor(data: DrawCards) {
        super(data, DrawCardsValidator)
    }

    isValid(state: HydratedZarcanaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        if (this.revealsInfo !== true) return false
        return (
            this.count <=
            Math.min(DRAW_OPTION, state.handRoom(this.factionId), state.drawableCount())
        )
    }

    apply(state: HydratedZarcanaGameState) {
        if (!this.isValid(state)) throw Error('Invalid DrawCards action')
        const drawn = state.drawCards(this.count)
        state.faction(this.factionId).addToHand(drawn)
        state.currentTurn().optionTaken = true
        this.metadata = { drawn, drawnCount: drawn.length }
    }
}
