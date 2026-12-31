import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

type Context = MachineContext<HydratedAlexandrosGameState>

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedAlexandrosGameState
> {
    isValidAction(_action: HydratedAction, _context: Context): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(_playerId: string, _context: Context): ActionType[] {
        return []
    }

    enter({ gameState }: Context) {
        gameState.activePlayerIds = []
    }

    onAction(_action: HydratedAction, _context: Context): MachineState {
        throw Error('No action is valid once the game is over')
    }
}
