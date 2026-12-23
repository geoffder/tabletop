import type { Point } from '@tabletop/common'
import { Facing, type Space } from '@tabletop/card-territory'
import type { CardLayout } from '../board/geometry.js'
import type { PlacedPiece } from '../board/placement.js'
import type { TablePyramid, TableTerritory } from '../board/tableBoard.js'
import type { BoardView } from '../board/view.js'
import { TEMPO } from './tempo.js'
import type { Charge, Outline, PowerEffect } from './effects/powerEffects.svelte.js'

// How long a pyramid takes to move, a pyramid to turn and a card to fly on the board.
export const MOVE_TIME = 0.42 * TEMPO
export const TURN_TIME = 0.5 * TEMPO
export const FLY_TIME = 0.62 * TEMPO

// A power's flavour over the board: the effect, the ring each minion that acts flashes, the
// pyramid a blow shatters, and the card it lands, whose flight the flavour waits for.
export type PowerShow = {
    effect?: PowerEffect
    charges: Charge[]
    shattered?: number
    landing?: number
}

// A change on the board as a title's power flavour reads it: the states before and after, every
// pyramid where it stood and stands, and where on screen the parts of the board are.
export type PowerScene<U> = {
    from: U
    to: U
    before: ReadonlyMap<number, PlacedPiece<TablePyramid>>
    after: ReadonlyMap<number, PlacedPiece<TablePyramid>>
    // Where a pyramid moved twice stops between.
    via?: Point
    layout: CardLayout
    view: BoardView
    // The outline round a pyramid's foot.
    round(placed: PlacedPiece<TablePyramid>): Outline
    // The outline of a card on the board.
    card(territory: TableTerritory): Outline
    // The middle of a pyramid's body on screen, where a blade leaves or strikes it.
    body(placed: PlacedPiece<TablePyramid>): Point
    // How tall a pyramid stands on screen.
    height(placed: PlacedPiece<TablePyramid>): number
    // A pyramid's tip on screen.
    tip(placed: PlacedPiece<TablePyramid>): Point
    centreOf(space: Space): Point
    territoryAt(state: U, space: Space): TableTerritory | undefined
    // A flash round each of these pyramids, as it stood, in a colour.
    chargesOf(pieceIds: readonly number[], color: string): Charge[]
}

// Whether a pyramid turning from one facing to another turns clockwise, seen from above: a
// quarter or half turn round the compass, or any turn up or down.
export function clockwise(from: Facing, to: Facing): boolean {
    const compass = [Facing.North, Facing.East, Facing.South, Facing.West]
    const a = compass.indexOf(from)
    const b = compass.indexOf(to)
    if (a < 0 || b < 0) return true
    return (b - a + 4) % 4 !== 3
}
