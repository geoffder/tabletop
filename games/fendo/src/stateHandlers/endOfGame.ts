import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedFendoGameState } from '../model/gameState.js'

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedFendoGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedFendoGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedFendoGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedFendoGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedFendoGameState>
    ): MachineState {
        throw Error('No actions valid in EndOfGame state')
    }
}
