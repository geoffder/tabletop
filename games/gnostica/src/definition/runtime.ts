import { DefaultStateLogger, Visibility, type GameRuntime } from '@tabletop/common'
import {
    GnosticaGameState,
    GnosticaGameStateValidator,
    type GnosticaProjectedState,
    type HydratedGnosticaGameState
} from '../model/gameState.js'
import { GnosticaActionSchemas } from './actionSchemas.js'
import { GnosticaApiActions } from './apiActions.js'
import { GnosticaColors } from './colors.js'
import { GnosticaGameExploration } from './exploration.js'
import { GnosticaHydrator } from './hydrator.js'
import { GnosticaGameInitializer } from './initializer.js'
import { GnosticaScoring } from './scoring.js'
import { GnosticaStateHandlers } from './stateHandlers.js'

export const GnosticaRuntime = {
    randomnessVersion: 1,
    exploration: new GnosticaGameExploration(),
    initializer: new GnosticaGameInitializer(),
    canonicalStateValidator: GnosticaGameStateValidator,
    hydrator: new GnosticaHydrator(),
    stateHandlers: GnosticaStateHandlers,
    apiActions: GnosticaApiActions,
    playerColors: GnosticaColors,
    scoring: new GnosticaScoring(),
    stateLogger: new DefaultStateLogger(),
    visibility: {
        state: Visibility.createProjector(GnosticaGameState),
        actions: Visibility.createActionProjector(GnosticaActionSchemas)
    }
} satisfies GameRuntime<GnosticaProjectedState, HydratedGnosticaGameState>
