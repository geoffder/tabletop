import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import type { HydratedFendoGameState, FendoGameState } from '@tabletop/fendo'
import { FendoRuntime } from '@tabletop/fendo'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { FendoGameColorizer } from './colorizer.js'
import GameTable from '../components/GameTable.svelte'
import { FendoGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

const fendoPlayerColorPalette: PlayerColorPalette = {
    [Color.White]: { fill: '#ede6d6', text: '#1a1612', contrast: '#1a1612' },
    [Color.Black]: { fill: '#18181a', text: '#f2efe8', contrast: '#f2efe8' },
    [Color.Red]: { fill: '#e2513f', text: '#ffffff', contrast: '#ffffff' },
    [Color.Orange]: { fill: '#e8661c', text: '#ffffff', contrast: '#ffffff' },
    [Color.Yellow]: { fill: '#f3c244', text: '#1b1b1b', contrast: '#1b1b1b' },
    [Color.Green]: { fill: '#3fa96a', text: '#ffffff', contrast: '#ffffff' },
    [Color.Blue]: { fill: '#3f8fd0', text: '#ffffff', contrast: '#ffffff' },
    [Color.Purple]: { fill: '#8a55a8', text: '#ffffff', contrast: '#ffffff' },
    [Color.Pink]: { fill: '#e2589f', text: '#ffffff', contrast: '#ffffff' },
    [Color.Brown]: { fill: '#9a5a2e', text: '#ffffff', contrast: '#ffffff' },
    [Color.Gray]: { fill: '#9aa3a6', text: '#111111', contrast: '#111111' }
}

export const FendoUiRuntime: GameUIRuntime<FendoGameState, HydratedFendoGameState> = {
    ...FendoRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: FendoGameSession,
    colorizer: new FendoGameColorizer(),
    playerColorPalette: fendoPlayerColorPalette
}
