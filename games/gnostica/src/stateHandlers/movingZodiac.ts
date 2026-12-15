import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedMoveZodiac, isMoveZodiac } from '../actions/moveZodiac.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { turnHolder } from './flow.js'

// The Star Wheel: place the zodiac pyramid, or move it one to three segments clockwise.
export class MovingZodiacStateHandler implements MachineStateHandler<
    HydratedMoveZodiac,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): action is HydratedMoveZodiac {
        return isMoveZodiac(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        return turnHolder(context.gameState) === playerId ? [ActionType.MoveZodiac] : []
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        _action: HydratedMoveZodiac,
        _context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        return MachineState.ChoosingOption
    }
}
