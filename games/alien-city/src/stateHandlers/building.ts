import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedBuild, isBuild } from '../actions/build.js'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { cityIsFinished, finishTurn, turnHolder } from './turnFlow.js'

export class BuildingStateHandler implements MachineStateHandler<
    HydratedBuild,
    HydratedAlienCityGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedAlienCityGameState>
    ): action is HydratedBuild {
        return isBuild(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedAlienCityGameState>
    ): ActionType[] {
        return [ActionType.Build]
    }

    enter(context: MachineContext<HydratedAlienCityGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    // A cap goes on at the end of a turn, but never as the last play of the game.
    onAction(
        action: HydratedBuild,
        context: MachineContext<HydratedAlienCityGameState>
    ): MachineState {
        const { gameState } = context
        if (!cityIsFinished(gameState) && gameState.canCap(action.playerId)) {
            return MachineState.Capping
        }
        const { next, passedPlayerId } = finishTurn(gameState, action.playerId)
        if (action.metadata && passedPlayerId !== undefined) {
            action.metadata.passedPlayerId = passedPlayerId
        }
        return next
    }
}
