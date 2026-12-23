import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { MinoaInfo } from '@tabletop/minoa'
import type { MinoaGameState, HydratedMinoaGameState } from '@tabletop/minoa'
import coverImg from '$lib/images/minoa-cover.webp'

export const UiDefinition: GameUiDefinition<MinoaGameState, HydratedMinoaGameState> = {
    info: {
        ...MinoaInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).MinoaUiRuntime
    }
}
