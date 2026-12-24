import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { ActionType } from '../definition/actions.js'
import { HydratedAlienCityGameState } from '../model/gameState.js'

export class EndOfGameStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedAlienCityGameState
> {
    isValidAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedAlienCityGameState>
    ): _action is HydratedAction {
        return false
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedAlienCityGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedAlienCityGameState>) {
        context.gameState.activePlayerIds = []
    }

    onAction(
        _action: HydratedAction,
        _context: MachineContext<HydratedAlienCityGameState>
    ): MachineState {
        throw Error('No actions valid in EndOfGame state')
    }
}
