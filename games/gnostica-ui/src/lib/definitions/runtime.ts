import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
import { GnosticaRuntime } from '@tabletop/gnostica'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { GnosticaGameColorizer } from './colorizer.js'
import GameTable from '../components/GameTable.svelte'
import { GnosticaGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

// The pyramids' plastic, a shade deeper so names in white read on it.
export const gnosticaPlayerColorPalette: PlayerColorPalette = {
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

export const GnosticaUiRuntime: GameUIRuntime<GnosticaProjectedState, HydratedGnosticaGameState> = {
    ...GnosticaRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: GnosticaGameSession,
    colorizer: new GnosticaGameColorizer(),
    playerColorPalette: gnosticaPlayerColorPalette
}
