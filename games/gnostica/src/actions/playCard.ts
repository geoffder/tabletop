import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

// A card from the hand to the discard pile; every pyramid of the colour is its minion.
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

    isValid(state: HydratedGnosticaGameState): boolean {
        return canPlayFromHand(state, this.playerId, this.factionId, this.cardId)
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid PlayCard action')
        playFromHand(state, this.factionId, this.cardId)
    }
}

// The card a player plays from the hand may instead ride on what they do with it next: a power
// use, a skip (as for a card with nothing to use), the Fool's turn-over or the High Priestess's
// draw. Other players then see the card only once it is acted on, never one tried and put back.
// The action is taken as if the card had been played just before it.
export const CarriedPlay = Type.Object({ play: Type.Optional(CardId) })

export type PlayCarrier = GameAction & { playerId: string; factionId: number; play?: number }

export function carriesPlay<A extends GameAction>(action: A): action is A & { play: number } {
    return 'play' in action && typeof action.play === 'number'
}

export function canPlayFromHand(
    state: HydratedGnosticaGameState,
    playerId: string,
    factionId: number,
    cardId: number
): boolean {
    if (!isTurnFaction(state, playerId, factionId)) return false
    return state.hasPyramids(factionId) && state.faction(factionId).holds(cardId)
}

export function playFromHand(state: HydratedGnosticaGameState, factionId: number, cardId: number) {
    state.faction(factionId).takeFromHand([cardId])
    state.discard.push(cardId)
    state.currentTurn().optionTaken = true
    state.pushCard(cardId, true)
}

// Plays the card an action carries, before the action's own step.
export function playCarried(state: HydratedGnosticaGameState, action: PlayCarrier) {
    if (!carriesPlay(action)) return
    if (!canPlayFromHand(state, action.playerId, action.factionId, action.play)) {
        throw Error('Invalid carried play')
    }
    playFromHand(state, action.factionId, action.play)
}
