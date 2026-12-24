import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import type { HydratedAlienCityGameState, AlienCityGameState } from '@tabletop/alien-city'
import { AlienCityRuntime } from '@tabletop/alien-city'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { AlienCityGameColorizer } from './colorizer.js'
import GameTable from '../components/GameTable.svelte'
import { AlienCityGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

const alienCityPlayerColorPalette: PlayerColorPalette = {
    [Color.White]: { fill: '#eceef2', text: '#1b1c22', contrast: '#1b1c22' },
    [Color.Black]: { fill: '#1c1b21', text: '#f1f0f4', contrast: '#f1f0f4' },
    [Color.Red]: { fill: '#e2513f', text: '#ffffff', contrast: '#ffffff' },
    [Color.Orange]: { fill: '#f97316', text: '#ffffff', contrast: '#ffffff' },
    [Color.Yellow]: { fill: '#f3c244', text: '#1b1b1b', contrast: '#1b1b1b' },
    [Color.Green]: { fill: '#3fa96a', text: '#ffffff', contrast: '#ffffff' },
    [Color.Blue]: { fill: '#3f8fd0', text: '#ffffff', contrast: '#ffffff' },
    [Color.Purple]: { fill: '#8a55a8', text: '#ffffff', contrast: '#ffffff' },
    [Color.Pink]: { fill: '#e2589f', text: '#ffffff', contrast: '#ffffff' },
    [Color.Brown]: { fill: '#9a5a2e', text: '#ffffff', contrast: '#ffffff' },
    [Color.Gray]: { fill: '#9aa3a6', text: '#111111', contrast: '#111111' }
}

export const AlienCityUiRuntime: GameUIRuntime<AlienCityGameState, HydratedAlienCityGameState> = {
    ...AlienCityRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: AlienCityGameSession,
    colorizer: new AlienCityGameColorizer(),
    playerColorPalette: alienCityPlayerColorPalette
}
