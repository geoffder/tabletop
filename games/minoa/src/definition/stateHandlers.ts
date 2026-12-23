import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import { MachineState } from './states.js'
import type { HydratedMinoaGameState } from '../model/gameState.js'
import { TakingTurnStateHandler } from '../stateHandlers/takingTurn.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'

export const MinoaStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedMinoaGameState>
> = {
    [MachineState.TakingTurn]: new TakingTurnStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
