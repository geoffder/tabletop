import type { Color, Point } from '@tabletop/common'
import {
    Facing,
    type HydratedGnosticaGameState,
    pieceFaction,
    type Pyramid,
    type Space
} from '@tabletop/gnostica'
import {
    CARD_LONG,
    CARD_SHORT,
    type CardLayout,
    headingOf,
    liesAcross,
    planCentre,
    slotOffsets,
    SQUARE_SIDE,
    STANDING_YAW
} from './geometry.js'
import type { PyramidColor, PyramidPose } from './pyramid.js'
import { onTable, type BoardView } from './view.js'

export type PlacedPiece = {
    pyramid: Pyramid
    // Where it stands on screen, and how far away on the table, for drawing far ones first.
    at: Point
    depth: number
    color: PyramidColor
    pose: PyramidPose
}

export function spaceKey(space: Space): string {
    return `${space.x},${space.y}`
}

export function screenCentre(layout: CardLayout, view: BoardView, space: Space): Point {
    const plan = planCentre(layout, space)
    return onTable(view, plan.x, plan.y)
}

// The upright card drawn at a space, and the turn that lays it across the weave.
export function cardBox(layout: CardLayout, space: Space) {
    if (layout.square) return { width: SQUARE_SIDE, height: SQUARE_SIDE, turn: 0 }
    return { width: CARD_SHORT, height: CARD_LONG, turn: liesAcross(layout, space) ? -90 : 0 }
}

export function pyramidColor(state: HydratedGnosticaGameState, pieceId: number): PyramidColor {
    return asPyramidColor(state.faction(pieceFaction(pieceId)).color)
}

export function asPyramidColor(color: Color): PyramidColor {
    switch (color) {
        case 'red':
        case 'yellow':
        case 'green':
        case 'blue':
        case 'purple':
        case 'black':
            return color
        default:
            throw Error(`No pyramids come in ${color}`)
    }
}

export function poseOfFacing(facing: Facing): PyramidPose {
    return facing === Facing.Up
        ? { kind: 'star', yaw: STANDING_YAW, lift: 0 }
        : { kind: 'ship', heading: headingOf(facing) }
}

// Every pyramid where the board draws it, far ones first.
export function placePieces(
    state: HydratedGnosticaGameState,
    layout: CardLayout,
    view: BoardView
): PlacedPiece[] {
    const bySpace = new Map<string, Pyramid[]>()
    for (const pyramid of state.board.pyramids) {
        const key = spaceKey(pyramid)
        bySpace.set(key, [...(bySpace.get(key) ?? []), pyramid])
    }
    const placed: PlacedPiece[] = []
    for (const group of bySpace.values()) {
        const first = group[0]
        if (!first) continue
        const offsets = slotOffsets(layout, first, group.length)
        const centre = planCentre(layout, first)
        group.forEach((pyramid, index) => {
            const offset = offsets[index] ?? { x: 0, y: 0 }
            const plan = { x: centre.x + offset.x, y: centre.y + offset.y }
            placed.push({
                pyramid,
                at: onTable(view, plan.x, plan.y),
                depth: plan.y,
                color: pyramidColor(state, pyramid.id),
                pose: poseOfFacing(pyramid.facing)
            })
        })
    }
    return placed.toSorted((a, b) => b.depth - a.depth || a.at.x - b.at.x)
}
