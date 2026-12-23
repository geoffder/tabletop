import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { FendoInfo } from '@tabletop/fendo'
import type { FendoGameState, HydratedFendoGameState } from '@tabletop/fendo'
import coverImg from '$lib/images/fendo-cover.webp'

export const UiDefinition: GameUiDefinition<FendoGameState, HydratedFendoGameState> = {
    info: {
        ...FendoInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).FendoUiRuntime
    }
}
