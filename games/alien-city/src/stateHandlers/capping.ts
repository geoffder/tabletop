import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedCapTower, isCapTower } from '../actions/capTower.js'
import { HydratedSkipCap, isSkipCap } from '../actions/skipCap.js'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { finishTurn, turnHolder } from './turnFlow.js'

type CappingAction = HydratedCapTower | HydratedSkipCap

export class CappingStateHandler implements MachineStateHandler<
    CappingAction,
    HydratedAlienCityGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedAlienCityGameState>
    ): action is CappingAction {
        return isCapTower(action) || isSkipCap(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedAlienCityGameState>
    ): ActionType[] {
        return [ActionType.CapTower, ActionType.SkipCap]
    }

    enter(context: MachineContext<HydratedAlienCityGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        action: CappingAction,
        context: MachineContext<HydratedAlienCityGameState>
    ): MachineState {
        const { next, passedPlayerId } = finishTurn(context.gameState, action.playerId)
        if (action.metadata && passedPlayerId !== undefined) {
            action.metadata.passedPlayerId = passedPlayerId
        }
        return next
    }
}
