import { DefaultStateLogger, type GameRuntime, Visibility } from '@tabletop/common'
import {
    AlexandrosGameState,
    AlexandrosGameStateValidator,
    type AlexandrosProjectedState,
    type HydratedAlexandrosGameState
} from '../model/gameState.js'
import { AlexandrosActionSchemas } from './actionSchemas.js'
import { AlexandrosColors } from './colors.js'
import { AlexandrosExploration } from './exploration.js'
import { AlexandrosHydrator } from './hydrator.js'
import { AlexandrosGameInitializer } from './initializer.js'
import { AlexandrosProgression } from './progression.js'
import { AlexandrosScoring } from './scoring.js'
import { AlexandrosStateHandlers } from './stateHandlers.js'

export const AlexandrosRuntime = {
    randomnessVersion: 1,
    initializer: new AlexandrosGameInitializer(),
    canonicalStateValidator: AlexandrosGameStateValidator,
    hydrator: new AlexandrosHydrator(),
    stateHandlers: AlexandrosStateHandlers,
    apiActions: AlexandrosActionSchemas,
    playerColors: AlexandrosColors,
    scoring: new AlexandrosScoring(),
    progression: new AlexandrosProgression(),
    exploration: new AlexandrosExploration(),
    stateLogger: new DefaultStateLogger(),
    visibility: {
        state: Visibility.createProjector(AlexandrosGameState),
        actions: Visibility.createActionProjector(AlexandrosActionSchemas)
    }
} satisfies GameRuntime<AlexandrosProjectedState, HydratedAlexandrosGameState>
