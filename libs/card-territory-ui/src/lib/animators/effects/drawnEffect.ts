import type { BoardView } from '../../board/view.js'

// The layers a flavour is drawn on, from the table up: the first three lie on the table under the
// pyramids, the rest over everything on the board, the `extra` ones on top.
export const LAYERS = [
    'wash',
    'wide',
    'line',
    'glow',
    'core',
    'sparks',
    'bits',
    'bitsLight',
    'extraLine',
    'extra',
    'extraLight'
] as const
export type Layer = (typeof LAYERS)[number]

export type Paint = { fill?: string; stroke?: string; width?: number }

// A shading by colours and how far along each is: from one edge of a shape to the other, at an angle
// from left to right in degrees, or outward from a bright spot, as a ball is lit.
export type Shade = {
    angle?: number
    round?: { x: number; y: number; r?: number }
    stops: readonly (readonly [at: number, color: string])[]
}

// One of a flavour's own shapes: its fill, plain or shaded, and its outline.
export type Ink = {
    fill?: string | Shade
    stroke?: string
    width?: number
    // Lying on the table, under the pyramids.
    under?: boolean
}

// Draws one layer, or one of the flavour's own inks by number, afresh: SVG path data in the board's
// units, how opaque it is, and how wide its stroke, if it has one.
export type Pen = (layer: Layer | number, d: string, opacity?: number, width?: number) => void

// Lays one of a flavour's card backs: its middle, how wide it is in the board's units, and its turn
// in degrees; or puts it away.
export type LayBack = (
    index: number,
    laid?: { x: number; y: number; width: number; turn: number; opacity?: number }
) => void

// A flavour of a title's own: its colours by layer, and how it is drawn at each moment, in plain
// shapes without filters (docs/phone-rendering.md). The board waits `lead` before it moves.
export type DrawnEffect = {
    kind: 'drawn'
    length: number
    lead?: number
    paints: Partial<Record<Layer, Paint>>
    // Its own shapes besides, drawn in order over the layers but the extra ones: those from
    // `backsAt` on over its card backs.
    inks?: readonly Ink[]
    backsAt?: number
    // The backs of cards it shows, as the player's own cards have them, each edged in a colour if
    // given one. They lie over every layer but the extra ones.
    backs?: readonly { edge?: string }[]
    draw(t: number, pen: Pen, view: BoardView, lay: LayBack): void
}

export const LAYER_CLASS: Record<Layer, string> = {
    wash: 'fx-wash',
    wide: 'fx-wide',
    line: 'fx-line',
    glow: 'fx-glow',
    core: 'fx-core',
    sparks: 'fx-sparks',
    bits: 'fx-bits',
    bitsLight: 'fx-bits-light',
    extraLine: 'fx-extra-line',
    extra: 'fx-extra',
    extraLight: 'fx-extra-light'
}
