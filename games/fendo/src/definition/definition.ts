import { defineGame } from '@tabletop/common'
import type { FendoGameState, HydratedFendoGameState } from '../model/gameState.js'
import { FendoInfo } from './info.js'
import { FendoRuntime } from './runtime.js'

export const Definition = defineGame<FendoGameState, HydratedFendoGameState>({
    info: FendoInfo,
    runtime: FendoRuntime
})
