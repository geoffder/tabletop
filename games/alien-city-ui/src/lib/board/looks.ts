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

// The piecepack suits the guilds wore first, or the Looney Labs edition's emblems.
export type Emblems = 'suits' | 'looney'
export const EMBLEM_SETS: readonly Emblems[] = ['suits', 'looney']

export function emblemLook(emblems: Emblems, guild: Guild, view: BoardView): string {
    return `emblem-${emblems}-${guild}${suffix(view)}`
}

// The emblem on its medallion, where a locked street paves its lot.
export function medallionLook(emblems: Emblems, guild: Guild, view: BoardView): string {
    return `medallion-${emblems}-${guild}${suffix(view)}`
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
