import * as Type from 'typebox'

// What a game is set up with, apart from the rules that play it, so the title's options, which
// the catalog loads, carry none of the board's code.

// Fendo is played on 7×7, or on 9×9 and 11×11 in the larger-board variant.
export type BoardSize = Type.Static<typeof BoardSize>
export const BoardSize = Type.Union([Type.Literal(7), Type.Literal(9), Type.Literal(11)])

export const BOARD_SIZES: readonly BoardSize[] = [7, 9, 11]

// A full set of pawns; a handicapped player leaves some of theirs in the box.
export const PAWNS_PER_COLOR = 7
export const FEWEST_PAWNS = 5
