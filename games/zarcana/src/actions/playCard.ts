import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { carriedPlayFields, carriesPlay } from '@tabletop/card-territory'
import { ActionType } from '../definition/actions.js'
import type { HydratedZarcanaGameState } from '../model/gameState.js'
import { FactionId } from '../model/board.js'
import { CardId } from '../model/cards.js'
import { isTurnFaction } from './acting.js'

// A card from the hand to the discard pile; any of the player's pyramids may use its power.
// Royalty played so is wild.
export type PlayCard = Type.Static<typeof PlayCard>
export const PlayCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlayCard),
            playerId: Type.String(),
            factionId: FactionId,
            cardId: CardId
        })
    ])
)

export const PlayCardValidator = Compile(PlayCard)

export function isPlayCard(action?: GameAction): action is PlayCard {
    return action?.type === ActionType.PlayCard
}

export class HydratedPlayCard extends HydratableAction<typeof PlayCard> implements PlayCard {
    declare type: ActionType.PlayCard
    declare playerId: string
    declare factionId: number
    declare cardId: number

    constructor(data: PlayCard) {
        super(data, PlayCardValidator)
    }

    isValid(state: HydratedZarcanaGameState): boolean {
        return canPlayFromHand(state, this.playerId, this.factionId, this.cardId)
    }

    apply(state: HydratedZarcanaGameState) {
        if (!this.isValid(state)) throw Error('Invalid PlayCard action')
        playFromHand(state, this.factionId, this.cardId)
    }
}

// The card played from the hand may instead ride on the first use of its power, or its skip, or
// the Fool's first turn-over (@tabletop/card-territory's carriedPlayFields): the action is taken
// as if the card had been played just before it.
export const CarriedPlay = Type.Object(carriedPlayFields(CardId))

export type PlayCarrier = GameAction & { playerId: string; factionId: number; play?: number }

export function canPlayFromHand(
    state: HydratedZarcanaGameState,
    playerId: string,
    factionId: number,
    cardId: number
): boolean {
    if (!isTurnFaction(state, playerId, factionId)) return false
    return state.hasPyramids(factionId) && state.faction(factionId).holds(cardId)
}

export function playFromHand(state: HydratedZarcanaGameState, factionId: number, cardId: number) {
    state.faction(factionId).takeFromHand([cardId])
    state.discard.push(cardId)
    state.currentTurn().optionTaken = true
    state.pushCard(cardId, { wildRoyalty: true })
}

// Plays the card an action carries, before the action's own step.
export function playCarried(state: HydratedZarcanaGameState, action: PlayCarrier) {
    if (!carriesPlay(action)) return
    if (!canPlayFromHand(state, action.playerId, action.factionId, action.play)) {
        throw Error('Invalid carried play')
    }
    playFromHand(state, action.factionId, action.play)
}
