import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedSkipPower, isSkipPower } from '../actions/skipPower.js'
import { HydratedTurnOverCard, isTurnOverCard } from '../actions/turnOverCard.js'
import { HydratedUsePower, isUsePower } from '../actions/usePower.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { PowerKind } from '../model/powers.js'
import { carriesPlay } from '@tabletop/card-territory'
import { afterPowers, tradeWouldRepeat, turnHolder } from './flow.js'

type PowerAction = HydratedUsePower | HydratedSkipPower | HydratedDrawCards | HydratedTurnOverCard

// The card's powers, one at a time; each may be left unused, but for the Fool's turn-overs
// while there is a card to turn over. The
// High Priestess's powers are discards and draws.
export class UsingPowersStateHandler implements MachineStateHandler<
    PowerAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is PowerAction {
        // A card is played only as the turn's option
        return !carriesPlay(action) && this.acceptsStep(action, context)
    }

    // Whether the action takes the step the powers are at, whatever card it carries.
    acceptsStep(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is PowerAction {
        const kind = context.gameState.currentStep()?.step.kind
        if (context.gameState.turnsOver()) return isTurnOverCard(action)
        if (kind === PowerKind.Reveal) return isSkipPower(action)
        if (isTurnOverCard(action)) return false
        if (isDrawCards(action)) return kind === PowerKind.Refresh
        if (isUsePower(action)) {
            return !tradeWouldRepeat(context.gameState, action.use, context.gameConfig)
        }
        return isSkipPower(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (turnHolder(state) !== playerId) return []
        const kind = state.currentStep()?.step.kind
        if (state.turnsOver()) return [ActionType.TurnOverCard]
        if (kind === PowerKind.Reveal) return [ActionType.SkipPower]
        const skip = state.currentTurn().moonSpace === undefined ? [ActionType.SkipPower] : []
        if (kind === PowerKind.Refresh) return [ActionType.DrawCards, ...skip]
        return [ActionType.UsePower, ...skip]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        const { gameState: state } = context
        state.activePlayerIds = [turnHolder(state)]
    }

    onAction(
        action: PowerAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        const { gameState: state } = context
        if (isDrawCards(action)) state.advance(1)
        return afterPowers(state)
    }
}
