import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import {
    type KingIsDeadProjectedState,
    KingIsDeadRuntime,
    type HydratedKingIsDeadGameState
} from '@tabletop/king-is-dead'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { KingIsDeadGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

const VELLUM = '#fbf3e0'
const INK = '#2b1c10'
const on = (fill: string, text: string) => ({ fill, text, contrast: text })

const kingIsDeadPlayerColorPalette: PlayerColorPalette = {
    [Color.Red]: on('#a8322b', VELLUM),
    [Color.Orange]: on('#d9732a', INK),
    [Color.Yellow]: on('#e0b23a', INK),
    [Color.Green]: on('#3f7a4c', VELLUM),
    [Color.Blue]: on('#35609f', VELLUM),
    [Color.Purple]: on('#74488f', VELLUM),
    [Color.Pink]: on('#c9618f', VELLUM),
    [Color.Brown]: on('#7a4b2b', VELLUM),
    [Color.Gray]: on('#85807a', VELLUM),
    [Color.Black]: on('#37322f', VELLUM),
    [Color.White]: on('#eee6d3', INK)
}

export const KingIsDeadUiRuntime: GameUIRuntime<
    KingIsDeadProjectedState,
    HydratedKingIsDeadGameState
> = {
    ...KingIsDeadRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: KingIsDeadGameSession,
    colorizer: new DefaultColorizer(),
    playerColorPalette: kingIsDeadPlayerColorPalette
}
