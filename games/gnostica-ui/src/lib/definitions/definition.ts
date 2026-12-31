import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { GnosticaInfo } from '@tabletop/gnostica'
import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
import coverImg from '$lib/images/gnostica-cover.webp'

export const UiDefinition: GameUiDefinition<GnosticaProjectedState, HydratedGnosticaGameState> = {
    info: {
        ...GnosticaInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities({ replay: true })
    },
    runtime: async () => {
        return (await import('./runtime.js')).GnosticaUiRuntime
    }
}
