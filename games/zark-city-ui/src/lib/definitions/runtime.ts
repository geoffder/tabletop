import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import type { ZarkCityProjectedState, HydratedZarkCityGameState } from '@tabletop/zark-city'
import { ZarkCityRuntime } from '@tabletop/zark-city'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { ZarkCityGameColorizer } from './colorizer.js'
import GameTable from '../components/GameTable.svelte'
import { ZarkCityGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

// The pyramids' plastic, a shade deeper so names in white read on it.
export const zarkCityPlayerColorPalette: PlayerColorPalette = {
    [Color.White]: { fill: '#ece9e2', text: '#1b1c1f', contrast: '#1b1c1f' },
    [Color.Black]: { fill: '#2b2a31', text: '#f2efe8', contrast: '#f2efe8' },
    [Color.Red]: { fill: '#cf3326', text: '#ffffff', contrast: '#ffffff' },
    [Color.Orange]: { fill: '#f97316', text: '#ffffff', contrast: '#ffffff' },
    [Color.Yellow]: { fill: '#f0c22a', text: '#1b1b1b', contrast: '#1b1b1b' },
    [Color.Green]: { fill: '#26a352', text: '#ffffff', contrast: '#ffffff' },
    [Color.Blue]: { fill: '#3b46d0', text: '#ffffff', contrast: '#ffffff' },
    [Color.Purple]: { fill: '#8f35c4', text: '#ffffff', contrast: '#ffffff' },
    [Color.Pink]: { fill: '#e2589f', text: '#ffffff', contrast: '#ffffff' },
    [Color.Brown]: { fill: '#9a5a2e', text: '#ffffff', contrast: '#ffffff' },
    [Color.Gray]: { fill: '#9aa3a6', text: '#111111', contrast: '#111111' }
}

export const ZarkCityUiRuntime: GameUIRuntime<ZarkCityProjectedState, HydratedZarkCityGameState> = {
    ...ZarkCityRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: ZarkCityGameSession,
    colorizer: new ZarkCityGameColorizer(),
    playerColorPalette: zarkCityPlayerColorPalette
}
