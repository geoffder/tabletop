import type { MachineStateHandler, HydratedAction } from '@tabletop/common'
import { MachineState } from './states.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { CappingStateHandler } from '../stateHandlers/capping.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import type { HydratedAlienCityGameState } from '../model/gameState.js'

export const AlienCityStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedAlienCityGameState>
> = {
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.Capping]: new CappingStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
