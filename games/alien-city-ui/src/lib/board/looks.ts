import { Guild, type Side } from '@tabletop/alien-city'
import type { BoardView } from './view.js'
import type { DomeGround, GlassColor } from './art/glass.js'

// The names the pre-rendered looks are saved under, a set for each view.

function suffix(view: BoardView): string {
    return view.flat ? '-flat' : ''
}

export const DOME_COLORS: readonly GlassColor[] = ['red', 'blue', 'green', 'black']

export function towerLook(guild: Guild, view: BoardView): string {
    return `tower-${guild}${suffix(view)}`
}

export function capLook(side: Side | 'white' | 'black', view: BoardView): string {
    return `cap-${side}${suffix(view)}`
}

export function towerShadowLook(view: BoardView): string {
    return `shadow-tower${suffix(view)}`
}

// What a cap adds to its tower's shadow.
export function capShadowLook(view: BoardView): string {
    return `shadow-cap${suffix(view)}`
}

export function domeLook(color: GlassColor | Guild, ground: DomeGround, view: BoardView): string {
    return `dome-${color}-on-${ground}${suffix(view)}`
}

// A look's light edge, drawn behind it where it stands on the dark (art/rim.ts): the tilted
// towers, caps and the domes on the panels, as the icons show them.
export function rimLook(look: string): string {
    return `${look}-rim`
}

// The piecepack suits the guilds wore first, or the Looney Labs edition's emblems.
export type Emblems = 'suits' | 'looney'
export const EMBLEM_SETS: readonly Emblems[] = ['suits', 'looney']

export function emblemLook(emblems: Emblems, guild: Guild, view: BoardView): string {
    return `emblem-${emblems}-${guild}${suffix(view)}`
}

// The emblem on its cast-iron cover, where a locked street paves its lot.
export function coverLook(emblems: Emblems, guild: Guild, view: BoardView): string {
    return `cover-${emblems}-${guild}${suffix(view)}`
}

export function tileLook(guild: Guild, view: BoardView): string {
    return `tile-${guild}${suffix(view)}`
}

export function frameLook(view: BoardView): string {
    return `board-frame${suffix(view)}`
}

export function shadowLook(view: BoardView): string {
    return `board-shadow${suffix(view)}`
}

export const FACE_LOOK = 'board-face'

// The slate table the board stands on, a square of TABLE_SIZE pixels that tiles.
export const TABLE_LOOK = 'table-slate'
export const TABLE_SIZE = 256
