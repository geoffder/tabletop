import {
    assertExists,
    type HydratedAction,
    type MachineStateHandler,
    MachineContext
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedMovePawn, isMovePawn } from '../actions/movePawn.js'
import { HydratedBuildFence, isBuildFence } from '../actions/buildFence.js'
import { HydratedPlacePawn, isPlacePawn } from '../actions/placePawn.js'
import { HydratedFendoGameState } from '../model/gameState.js'
import { finishTurn, turnHolder } from './turnFlow.js'

type TurnAction = HydratedMovePawn | HydratedBuildFence | HydratedPlacePawn

export class TakingTurnStateHandler implements MachineStateHandler<
    TurnAction,
    HydratedFendoGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedFendoGameState>
    ): action is TurnAction {
        return isMovePawn(action) || isBuildFence(action) || isPlacePawn(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedFendoGameState>
    ): ActionType[] {
        const state = context.gameState
        const actions: ActionType[] = []
        if (state.builders(playerId).length > 0) {
            actions.push(ActionType.MovePawn, ActionType.BuildFence)
        }
        if (state.placements(playerId).length > 0) actions.push(ActionType.PlacePawn)
        return actions
    }

    enter(context: MachineContext<HydratedFendoGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(action: TurnAction, context: MachineContext<HydratedFendoGameState>): MachineState {
        if (isMovePawn(action)) return MachineState.BuildingFence
        const { next, passedPlayerId, ending } = finishTurn(context.gameState, action.playerId)
        assertExists(action.metadata, 'A fence or a placement records what it did')
        if (passedPlayerId !== undefined) action.metadata.passedPlayerId = passedPlayerId
        if (isBuildFence(action) && ending !== undefined) action.metadata.ending = ending
        return next
    }
}
