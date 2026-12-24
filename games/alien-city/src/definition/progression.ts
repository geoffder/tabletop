import type { GameProgress, GameProgression } from '@tabletop/common'
import { HydratedAlienCityGameState, type AlienCityGameState } from '../model/gameState.js'
import { STRUCTURE_COUNT } from '../model/pieces.js'
import { MachineState } from './states.js'

export class AlienCityProgression implements GameProgression<AlienCityGameState> {
    progress(state: AlienCityGameState): GameProgress {
        const built = new HydratedAlienCityGameState(state).board.buildings.length
        return {
            fraction: Math.min(1, built / STRUCTURE_COUNT),
            label: `${built} of ${STRUCTURE_COUNT} built`,
            ...(state.machineState === MachineState.EndOfGame ? { final: true } : {})
        }
    }
}
