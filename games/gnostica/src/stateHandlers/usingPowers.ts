import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedSkipPower, isSkipPower } from '../actions/skipPower.js'
import { HydratedTurnOverCard, isTurnOverCard, TurnOverCard } from '../actions/turnOverCard.js'
import { HydratedUsePower, isUsePower } from '../actions/usePower.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { PowerKind } from '../model/powers.js'
import { afterPowers, needsTurnOver, turnHolder } from './flow.js'

type PowerAction = HydratedUsePower | HydratedSkipPower | HydratedDrawCards | HydratedTurnOverCard

// The card's powers, one at a time; each may be left unused. The Fool's turn-overs happen by
// themselves, and the High Priestess's powers are discards and draws.
export class UsingPowersStateHandler implements MachineStateHandler<
    PowerAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is PowerAction {
        const kind = context.gameState.currentStep()?.step.kind
        if (isTurnOverCard(action)) return kind === PowerKind.Reveal
        if (isDrawCards(action)) return kind === PowerKind.Refresh
        return isUsePower(action) || isSkipPower(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (turnHolder(state) !== playerId) return []
        const kind = state.currentStep()?.step.kind
        if (kind === PowerKind.Reveal) return []
        const skip = state.currentTurn().moonSpace === undefined ? [ActionType.SkipPower] : []
        if (kind === PowerKind.Refresh) return [ActionType.DrawCards, ...skip]
        return [ActionType.UsePower, ...skip]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        const { gameState: state } = context
        if (needsTurnOver(state)) {
            state.activePlayerIds = []
            context.addSystemAction(TurnOverCard, { revealsInfo: true })
            return
        }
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
