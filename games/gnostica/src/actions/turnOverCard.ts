import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId } from '../model/cards.js'
import { FactionId } from '../model/pyramids.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { isTurnFaction } from './acting.js'
import { CarriedPlay, playCarried } from './playCard.js'

export type TurnOverCardMetadata = Type.Static<typeof TurnOverCardMetadata>
export const TurnOverCardMetadata = Type.Object({ cardId: CardId })

// The Fool turns over the top card of the draw pile, which is then played. The player turns it
// over, as they would draw, so the card it finds is never a surprise mid-tap.
export type TurnOverCard = Type.Static<typeof TurnOverCard>
export const TurnOverCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.TurnOverCard),
            playerId: Type.String(),
            factionId: FactionId,
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(TurnOverCardMetadata)
        }),
        CarriedPlay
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
    declare playerId: string
    declare factionId: number
    declare revealsInfo: true
    declare metadata?: TurnOverCardMetadata
    declare play?: number

    constructor(data: TurnOverCard) {
        super(data, TurnOverCardValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        return isTurnFaction(state, this.playerId, this.factionId) && state.turnsOver()
    }

    apply(state: HydratedGnosticaGameState) {
        playCarried(state, this)
        if (!this.isValid(state)) throw Error('Invalid TurnOverCard action')
        const [cardId] = state.drawCards(1)
        assertExists(cardId, 'A card to turn over')
        state.discard.push(cardId)
        state.advanceTo(cardId, true)
        this.metadata = { cardId }
    }
}
