import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { MachineState } from '../definition/states.js'

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        throw Error('No actions are valid once the game is over')
    }
}
