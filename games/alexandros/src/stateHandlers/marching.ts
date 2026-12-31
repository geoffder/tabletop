import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { type HydratedMarch, isMarch } from '../actions/march.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'
import { turnHolder } from './turnFlow.js'

type Context = MachineContext<HydratedAlexandrosGameState>

export class MarchingStateHandler implements MachineStateHandler<
    HydratedMarch,
    HydratedAlexandrosGameState
> {
    isValidAction(action: HydratedAction, _context: Context): action is HydratedMarch {
        return isMarch(action)
    }

    validActionsForPlayer(playerId: string, { gameState }: Context): ActionType[] {
        return turnHolder(gameState) === playerId ? [ActionType.March] : []
    }

    enter({ gameState }: Context) {
        gameState.activePlayerIds = [turnHolder(gameState)]
    }

    onAction(_action: HydratedMarch, _context: Context): MachineState {
        return MachineState.Acting
    }
}
