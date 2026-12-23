import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import { MachineState } from './states.js'
import type { HydratedFendoGameState } from '../model/gameState.js'
import { TakingTurnStateHandler } from '../stateHandlers/takingTurn.js'
import { BuildingFenceStateHandler } from '../stateHandlers/buildingFence.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'

export const FendoStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedFendoGameState>
> = {
    [MachineState.TakingTurn]: new TakingTurnStateHandler(),
    [MachineState.BuildingFence]: new BuildingFenceStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
