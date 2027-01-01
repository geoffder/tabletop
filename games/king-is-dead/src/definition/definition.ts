import { defineGame } from '@tabletop/common'
import type { KingIsDeadProjectedState, HydratedKingIsDeadGameState } from '../model/gameState.js'
import { KingIsDeadInfo } from './info.js'
import { KingIsDeadRuntime } from './runtime.js'

export const Definition = defineGame<KingIsDeadProjectedState, HydratedKingIsDeadGameState>({
    info: KingIsDeadInfo,
    runtime: KingIsDeadRuntime
})
