import { defineGame } from '@tabletop/common'
import type { AlienCityGameState, HydratedAlienCityGameState } from '../model/gameState.js'
import { AlienCityInfo } from './info.js'
import { AlienCityRuntime } from './runtime.js'

export const Definition = defineGame<AlienCityGameState, HydratedAlienCityGameState>({
    info: AlienCityInfo,
    runtime: AlienCityRuntime
})
