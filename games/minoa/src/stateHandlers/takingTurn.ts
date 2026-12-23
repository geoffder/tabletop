import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedPlaceStick, isPlaceStick } from '../actions/placeStick.js'
import { HydratedMinoaGameState } from '../model/gameState.js'
import { finishTurn, turnHolder } from './turnFlow.js'

export class TakingTurnStateHandler implements MachineStateHandler<
    HydratedPlaceStick,
    HydratedMinoaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedMinoaGameState>
    ): action is HydratedPlaceStick {
        return isPlaceStick(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedMinoaGameState>
    ): ActionType[] {
        const { gameState } = context
        if (turnHolder(gameState) !== playerId) return []
        return gameState.hasMove(playerId) ? [ActionType.PlaceStick] : []
    }

    enter(context: MachineContext<HydratedMinoaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        _action: HydratedPlaceStick,
        context: MachineContext<HydratedMinoaGameState>
    ): MachineState {
        const { gameState } = context
        return finishTurn(gameState, turnHolder(gameState))
    }
}
