import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    AlienCityGameStateValidator,
    type HydratedAlienCityGameState,
    type AlienCityGameState
} from '../model/gameState.js'
import { AlienCityHydrator } from './hydrator.js'
import { AlienCityGameInitializer } from './initializer.js'
import { AlienCityApiActions } from './apiActions.js'
import { AlienCityStateHandlers } from './stateHandlers.js'
import { AlienCityColors } from './colors.js'
import { AlienCityScoring } from './scoring.js'
import { AlienCityProgression } from './progression.js'

export const AlienCityRuntime: GameRuntime<AlienCityGameState, HydratedAlienCityGameState> = {
    randomnessVersion: 1,
    initializer: new AlienCityGameInitializer(),
    canonicalStateValidator: AlienCityGameStateValidator,
    hydrator: new AlienCityHydrator(),
    stateHandlers: AlienCityStateHandlers,
    apiActions: AlienCityApiActions,
    playerColors: AlienCityColors,
    stateLogger: new DefaultStateLogger(),
    scoring: new AlienCityScoring(),
    progression: new AlienCityProgression()
}
