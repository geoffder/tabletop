import type {
    GameUIRuntime,
    PlayerColorPalette
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { Color } from '@tabletop/common'
import {
    type AlexandrosProjectedState,
    AlexandrosRuntime,
    type HydratedAlexandrosGameState
} from '@tabletop/alexandros'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { AlexandrosGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

const SLIP = '#f8efd8'
const INK = '#1d1512'
const on = (fill: string, text: string) => ({ fill, text, contrast: text })

const alexandrosPlayerColorPalette: PlayerColorPalette = {
    [Color.Red]: on('#bf2f26', SLIP),
    [Color.Orange]: on('#e07b26', INK),
    [Color.Yellow]: on('#e9c034', INK),
    [Color.Green]: on('#1f7d50', SLIP),
    [Color.Blue]: on('#2a57a5', SLIP),
    [Color.Purple]: on('#76439b', SLIP),
    [Color.Pink]: on('#d2558f', SLIP),
    [Color.Brown]: on('#7d4a26', SLIP),
    [Color.Gray]: on('#85807a', SLIP),
    [Color.Black]: on('#2f2925', SLIP),
    [Color.White]: on('#f3eee2', INK)
}

export const AlexandrosUiRuntime: GameUIRuntime<
    AlexandrosProjectedState,
    HydratedAlexandrosGameState
> = {
    ...AlexandrosRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: AlexandrosGameSession,
    colorizer: new DefaultColorizer(),
    playerColorPalette: alexandrosPlayerColorPalette
}
