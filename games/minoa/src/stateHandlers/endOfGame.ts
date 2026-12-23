import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedMinoaGameState } from '../model/gameState.js'

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedMinoaGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedMinoaGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedMinoaGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedMinoaGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedMinoaGameState>
    ): MachineState {
        throw Error('No actions valid in EndOfGame state')
    }
}
