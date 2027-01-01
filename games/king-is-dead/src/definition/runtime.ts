import { DefaultStateLogger, type GameRuntime, Visibility } from '@tabletop/common'
import {
    KingIsDeadGameState,
    KingIsDeadGameStateValidator,
    type KingIsDeadProjectedState,
    type HydratedKingIsDeadGameState
} from '../model/gameState.js'
import { KingIsDeadActionSchemas } from './actionSchemas.js'
import { KingIsDeadColors } from './colors.js'
import { KingIsDeadExploration } from './exploration.js'
import { KingIsDeadHydrator } from './hydrator.js'
import { KingIsDeadGameInitializer } from './initializer.js'
import { KingIsDeadProgression } from './progression.js'
import { KingIsDeadScoring } from './scoring.js'
import { KingIsDeadStateHandlers } from './stateHandlers.js'

export const KingIsDeadRuntime = {
    randomnessVersion: 1,
    initializer: new KingIsDeadGameInitializer(),
    canonicalStateValidator: KingIsDeadGameStateValidator,
    hydrator: new KingIsDeadHydrator(),
    stateHandlers: KingIsDeadStateHandlers,
    apiActions: KingIsDeadActionSchemas,
    playerColors: KingIsDeadColors,
    scoring: new KingIsDeadScoring(),
    progression: new KingIsDeadProgression(),
    exploration: new KingIsDeadExploration(),
    stateLogger: new DefaultStateLogger(),
    visibility: {
        state: Visibility.createProjector(KingIsDeadGameState),
        actions: Visibility.createActionProjector(KingIsDeadActionSchemas)
    }
} satisfies GameRuntime<KingIsDeadProjectedState, HydratedKingIsDeadGameState>
