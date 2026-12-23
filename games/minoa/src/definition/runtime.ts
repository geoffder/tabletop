import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    MinoaGameStateValidator,
    type HydratedMinoaGameState,
    type MinoaGameState
} from '../model/gameState.js'
import { MinoaHydrator } from './hydrator.js'
import { MinoaGameInitializer } from './initializer.js'
import { MinoaApiActions } from './apiActions.js'
import { MinoaStateHandlers } from './stateHandlers.js'
import { MinoaColors } from './colors.js'
import { MinoaScoring } from './scoring.js'

export const MinoaRuntime: GameRuntime<MinoaGameState, HydratedMinoaGameState> = {
    randomnessVersion: 1,
    initializer: new MinoaGameInitializer(),
    canonicalStateValidator: MinoaGameStateValidator,
    hydrator: new MinoaHydrator(),
    stateHandlers: MinoaStateHandlers,
    apiActions: MinoaApiActions,
    playerColors: MinoaColors,
    stateLogger: new DefaultStateLogger(),
    scoring: new MinoaScoring()
}
