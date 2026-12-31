import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { AlexandrosInfo } from '@tabletop/alexandros'
import type { AlexandrosProjectedState, HydratedAlexandrosGameState } from '@tabletop/alexandros'
import coverImg from '$lib/images/alexandros-cover.webp'

export const UiDefinition: GameUiDefinition<AlexandrosProjectedState, HydratedAlexandrosGameState> =
    {
        info: {
            ...AlexandrosInfo,
            thumbnailUrl: coverImg,
            clientCapabilities: gameClientCapabilities({ replay: true })
        },
        runtime: async () => {
            return (await import('./runtime.js')).AlexandrosUiRuntime
        }
    }
