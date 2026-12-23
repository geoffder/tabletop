import {
    assertExists,
    type HydratedAction,
    type MachineStateHandler,
    MachineContext
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedBuildFence, isBuildFence } from '../actions/buildFence.js'
import { HydratedFendoGameState } from '../model/gameState.js'
import { finishTurn, turnHolder } from './turnFlow.js'

export class BuildingFenceStateHandler implements MachineStateHandler<
    HydratedBuildFence,
    HydratedFendoGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedFendoGameState>
    ): action is HydratedBuildFence {
        return isBuildFence(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedFendoGameState>
    ): ActionType[] {
        return [ActionType.BuildFence]
    }

    enter(context: MachineContext<HydratedFendoGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        action: HydratedBuildFence,
        context: MachineContext<HydratedFendoGameState>
    ): MachineState {
        const { next, passedPlayerId, ending } = finishTurn(context.gameState, action.playerId)
        assertExists(action.metadata, 'A fence records where it went')
        if (passedPlayerId !== undefined) action.metadata.passedPlayerId = passedPlayerId
        if (ending !== undefined) action.metadata.ending = ending
        return next
    }
}
