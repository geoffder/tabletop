import { defineGame } from '@tabletop/common'
import type { HydratedMinoaGameState, MinoaGameState } from '../model/gameState.js'
import { MinoaInfo } from './info.js'
import { MinoaRuntime } from './runtime.js'

export const Definition = defineGame<MinoaGameState, HydratedMinoaGameState>({
    info: MinoaInfo,
    runtime: MinoaRuntime
})
