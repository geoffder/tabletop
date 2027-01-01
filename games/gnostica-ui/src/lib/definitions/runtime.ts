import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
import { GnosticaRuntime } from '@tabletop/gnostica'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { PyramidColorizer, pyramidPlayerColorPalette } from '@tabletop/card-territory-ui'
import GameTable from '../components/GameTable.svelte'
import { GnosticaGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

export const GnosticaUiRuntime: GameUIRuntime<GnosticaProjectedState, HydratedGnosticaGameState> = {
    ...GnosticaRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: GnosticaGameSession,
    colorizer: new PyramidColorizer(),
    playerColorPalette: pyramidPlayerColorPalette
}
