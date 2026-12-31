import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'
import { ActingStateHandler } from '../stateHandlers/acting.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { MarchingStateHandler } from '../stateHandlers/marching.js'
import { MachineState } from './states.js'

export const AlexandrosStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedAlexandrosGameState>
> = {
    [MachineState.Marching]: new MarchingStateHandler(),
    [MachineState.Acting]: new ActingStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
