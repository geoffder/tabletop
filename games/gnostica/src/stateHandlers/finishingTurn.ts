import {
    ActionSource,
    type HydratedAction,
    type MachineStateHandler,
    MachineContext
} from '@tabletop/common'
import { HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import { HydratedRollZodiac, isRollZodiac } from '../actions/rollZodiac.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { endTurn, nextTurnAfterRoll, turnHolder, wouldRepeat } from './flow.js'

type FinishingAction = HydratedEndTurn | HydratedRollZodiac

// End the turn, or end it and call a challenge. The Star Wheel's roll follows.
export class FinishingTurnStateHandler implements MachineStateHandler<
    FinishingAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is FinishingAction {
        // Only the game rolls, once the turn is closed: a player sending this would skip that
        if (isRollZodiac(action)) return action.source === ActionSource.System
        if (!isEndTurn(action)) return false
        return !wouldRepeat(context.gameState, action.challenge, context.gameConfig)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (state.activePlayerIds.length === 0 || turnHolder(state) !== playerId) return []
        return [ActionType.EndTurn]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        const { gameState: state } = context
        if (state.turnManager.currentTurn() === undefined) return
        state.activePlayerIds = [turnHolder(state)]
    }

    onAction(
        action: FinishingAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        if (isRollZodiac(action)) return nextTurnAfterRoll(context.gameState)
        return endTurn(action, context)
    }
}
