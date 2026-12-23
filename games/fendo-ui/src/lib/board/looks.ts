import { Color } from '@tabletop/common'
import type { PawnColor } from '@tabletop/fendo'

// The names of the pieces' looks on the sheet (scripts/render-looks.mjs), straight down with
// "-flat".
const flatOf = (flat: boolean) => (flat ? '-flat' : '')

export function pawnLook(color: PawnColor, flat: boolean): string {
    return `pawn-${color === Color.White ? 'white' : 'orange'}${flatOf(flat)}`
}

export function pawnShadowLook(flat: boolean): string {
    return `pawn-shadow${flatOf(flat)}`
}

// A stick lying across the screen, or up it.
export function stickLook(across: boolean, flat: boolean): string {
    return `stick-${across ? 'across' : 'along'}${flatOf(flat)}`
}

export function stickShadowLook(across: boolean, flat: boolean): string {
    return `stick-shadow-${across ? 'across' : 'along'}${flatOf(flat)}`
}
