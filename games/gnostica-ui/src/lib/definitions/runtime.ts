import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
import { GnosticaRuntime } from '@tabletop/gnostica'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { GnosticaGameColorizer } from './colorizer.js'
import GameTable from '../components/GameTable.svelte'
import { GnosticaGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'
import { gnosticaPlayerColorPalette } from './palette.js'

export { gnosticaPlayerColorPalette }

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
