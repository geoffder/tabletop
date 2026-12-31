import { defineGame } from '@tabletop/common'
import type { AlexandrosProjectedState, HydratedAlexandrosGameState } from '../model/gameState.js'
import { AlexandrosInfo } from './info.js'
import { AlexandrosRuntime } from './runtime.js'

export const Definition = defineGame<AlexandrosProjectedState, HydratedAlexandrosGameState>({
    info: AlexandrosInfo,
    runtime: AlexandrosRuntime
})
