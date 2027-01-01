import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { KingIsDeadInfo } from '@tabletop/king-is-dead'
import type { KingIsDeadProjectedState, HydratedKingIsDeadGameState } from '@tabletop/king-is-dead'
import coverImg from '$lib/images/king-is-dead-cover.webp'

export const UiDefinition: GameUiDefinition<KingIsDeadProjectedState, HydratedKingIsDeadGameState> =
    {
        info: {
            ...KingIsDeadInfo,
            thumbnailUrl: coverImg,
            clientCapabilities: gameClientCapabilities({ replay: true })
        },
        runtime: async () => {
            return (await import('./runtime.js')).KingIsDeadUiRuntime
        }
    }
