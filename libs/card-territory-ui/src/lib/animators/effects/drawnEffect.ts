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

// Draws one layer afresh: SVG path data in the board's units, how opaque it is, and how wide its
// stroke, if it has one.
export type Pen = (layer: Layer, d: string, opacity?: number, width?: number) => void

// A flavour of a title's own: its colours by layer, and how it is drawn at each moment, in plain
// shapes without filters (docs/phone-rendering.md). The board waits `lead` before it moves.
export type DrawnEffect = {
    kind: 'drawn'
    length: number
    lead?: number
    paints: Partial<Record<Layer, Paint>>
    draw(t: number, pen: Pen, view: BoardView): void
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
