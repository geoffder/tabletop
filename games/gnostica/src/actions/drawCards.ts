import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, Visibility } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId, HAND_LIMIT } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'
import { CarriedPlay, playCarried } from './playCard.js'

export type DrawCardsMetadata = Type.Static<typeof DrawCardsMetadata>
export const DrawCardsMetadata = Type.Object({
    drawn: Visibility.protect(Type.Array(CardId), { policy: Visibility.Policy.Actor }),
    drawnCount: Type.Integer({ minimum: 0, maximum: HAND_LIMIT })
})

// Discard any cards, then draw up to six or fewer: a turn's option, the High Priestess's power,
// or the free refresh after a repeated position. Drawing nothing passes. A draw must say it
// reveals information, so Undo cannot take back the cards seen.
export type DrawCards = Type.Static<typeof DrawCards>
export const DrawCards = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DrawCards),
            playerId: Type.String(),
            factionId: FactionId,
            discards: Type.Array(CardId, { maxItems: HAND_LIMIT }),
            drawCount: Type.Integer({ minimum: 0, maximum: HAND_LIMIT }),
            metadata: Type.Optional(DrawCardsMetadata)
        }),
        CarriedPlay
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
    declare discards: number[]
    declare drawCount: number
    declare metadata?: DrawCardsMetadata
    declare play?: number

    constructor(data: DrawCards) {
        super(data, DrawCardsValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        if (this.drawCount > 0 && this.revealsInfo !== true) return false
        const faction = state.faction(this.factionId)
        if (new Set(this.discards).size !== this.discards.length) return false
        if (!this.discards.every((cardId) => faction.holds(cardId))) return false
        const room = HAND_LIMIT - (faction.handCount - this.discards.length)
        return (
            this.drawCount <= room && this.drawCount <= state.drawableCount() + this.discards.length
        )
    }

    apply(state: HydratedGnosticaGameState) {
        playCarried(state, this)
        if (!this.isValid(state)) throw Error('Invalid DrawCards action')
        const faction = state.faction(this.factionId)
        faction.takeFromHand(this.discards)
        state.discard.push(...this.discards)
        const drawn = state.drawCards(this.drawCount)
        faction.addToHand(drawn)
        this.metadata = { drawn, drawnCount: drawn.length }
    }
}
