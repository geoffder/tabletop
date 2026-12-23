import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    FendoGameStateValidator,
    type HydratedFendoGameState,
    type FendoGameState
} from '../model/gameState.js'
import { FendoHydrator } from './hydrator.js'
import { FendoGameInitializer } from './initializer.js'
import { FendoApiActions } from './apiActions.js'
import { FendoStateHandlers } from './stateHandlers.js'
import { FendoColors } from './colors.js'
import { FendoScoring } from './scoring.js'
import { FendoProgression } from './progression.js'

export const FendoRuntime: GameRuntime<FendoGameState, HydratedFendoGameState> = {
    randomnessVersion: 1,
    initializer: new FendoGameInitializer(),
    canonicalStateValidator: FendoGameStateValidator,
    hydrator: new FendoHydrator(),
    stateHandlers: FendoStateHandlers,
    apiActions: FendoApiActions,
    playerColors: FendoColors,
    stateLogger: new DefaultStateLogger(),
    scoring: new FendoScoring(),
    progression: new FendoProgression()
}
