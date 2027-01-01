import { carriesPlay } from '@tabletop/card-territory'
import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedActivateCard, isActivateCard } from '../actions/activateCard.js'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedOrient, isOrient } from '../actions/orient.js'
import { HydratedPlacePyramid, isPlacePyramid } from '../actions/placePyramid.js'
import { canPlayFromHand, HydratedPlayCard, isPlayCard, playFromHand } from '../actions/playCard.js'
import { HydratedSkipPower, isSkipPower } from '../actions/skipPower.js'
import { HydratedTurnOverCard, isTurnOverCard } from '../actions/turnOverCard.js'
import { HydratedUsePower, isUsePower } from '../actions/usePower.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { pieceFaction } from '../model/pyramids.js'
import { afterPowers, turnHolder } from './flow.js'
import { UsingPowersStateHandler } from './usingPowers.js'

// What the player does with a card played from the hand, carrying the play (playCard.ts).
type CarrierAction = HydratedUsePower | HydratedSkipPower | HydratedTurnOverCard | HydratedDrawCards

type OptionAction =
    | HydratedPlacePyramid
    | HydratedActivateCard
    | HydratedPlayCard
    | HydratedDrawCards
    | HydratedOrient
    | CarrierAction

const usingPowers = new UsingPowersStateHandler()

function isCarrier(action: HydratedAction): action is CarrierAction & { play: number } {
    return (
        carriesPlay(action) &&
        (isUsePower(action) || isSkipPower(action) || isTurnOverCard(action) || isDrawCards(action))
    )
}

// The turn's one option. Without pyramids on the board, the only one is to place a small one.
export class ChoosingOptionStateHandler implements MachineStateHandler<
    OptionAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is OptionAction {
        const factionId = context.gameState.currentTurn().factionId
        if (!context.gameState.hasPyramids(factionId)) return isPlacePyramid(action)
        if (isCarrier(action)) {
            // Valid where the play leads, as if the card had been played just before
            const state = context.gameState
            if (!canPlayFromHand(state, action.playerId, action.factionId, action.play))
                return false
            const trial = state.trialCopy(action.factionId)
            playFromHand(trial, action.factionId, action.play)
            // Every card has a power, so a play always leads to using it
            if (afterPowers(trial) !== MachineState.UsingPowers) return false
            const after = new MachineContext({ gameConfig: context.gameConfig, gameState: trial })
            return usingPowers.acceptsStep(action, after)
        }
        return (
            isActivateCard(action) || isPlayCard(action) || isDrawCards(action) || isOrient(action)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (turnHolder(state) !== playerId) return []
        const faction = state.turnFaction()
        if (!state.hasPyramids(faction.id)) return [ActionType.PlacePyramid]
        const onTerritory = state.board.pyramids.some(
            (pyramid) =>
                pieceFaction(pyramid.id) === faction.id &&
                state.board.territoryAt(pyramid) !== undefined
        )
        return [
            ...(onTerritory ? [ActionType.ActivateCard] : []),
            ...(faction.handCount > 0 ? [ActionType.PlayCard] : []),
            ActionType.DrawCards,
            ActionType.Orient
        ]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        action: OptionAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        const { gameState: state } = context
        if (isCarrier(action)) {
            // The action has played the card and taken its first step, as if in its powers
            return usingPowers.onAction(action, context)
        }
        if (isActivateCard(action) || isPlayCard(action)) return afterPowers(state)
        state.currentTurn().optionTaken = true
        return MachineState.FinishingTurn
    }
}
