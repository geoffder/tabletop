import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { AlienCityInfo } from '@tabletop/alien-city'
import type { AlienCityGameState, HydratedAlienCityGameState } from '@tabletop/alien-city'
import coverImg from '$lib/images/alien-city-cover.webp'

export const UiDefinition: GameUiDefinition<AlienCityGameState, HydratedAlienCityGameState> = {
    info: {
        ...AlienCityInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities({ replay: true })
    },
    runtime: async () => {
        return (await import('./runtime.js')).AlienCityUiRuntime
    }
}
