import { defineGame } from '@tabletop/common'
import type { GnosticaProjectedState, HydratedGnosticaGameState } from '../model/gameState.js'
import { GnosticaInfo } from './info.js'
import { GnosticaRuntime } from './runtime.js'

export const Definition = defineGame<GnosticaProjectedState, HydratedGnosticaGameState>({
    info: GnosticaInfo,
    runtime: GnosticaRuntime
})
