import type { Color, Point } from '@tabletop/common'
import {
    type Board,
    Facing,
    type HydratedGnosticaGameState,
    isMajor,
    pieceFaction,
    pieceSize,
    type PyramidSize,
    type Pyramid,
    type Space
} from '@tabletop/gnostica'
import {
    CARD_LONG,
    CARD_SHORT,
    cardFootprint,
    type CardLayout,
    headingOf,
    liesAcross,
    planCentre,
    SQUARE_SIDE,
    STANDING_YAW,
    tableFacing
} from './geometry.js'
import { PYRAMID_BASE, shipFootprint, type PyramidColor, type PyramidPose } from './pyramid.js'
import { coinEdge, coinSlots, coinZone, faceZone, nameZone } from './coins.js'
import { coinLook } from './coinLook.svelte.js'
import { faceDodgeBoxes } from './dodge.js'
import type { DodgeCircle } from './dodgeZones.js'
import { type Footprint, slotOffsets } from './slots.js'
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

// The room a pyramid takes on the table, drawn `scale` times its size: the box round a standing
// one's base, turned as it stands; a lying one's length and width.
export function footprintOf(
    size: PyramidSize,
    pose: PyramidPose | undefined,
    scale: number
): Footprint {
    if (pose?.kind === 'ship') {
        const { across, deep } = shipFootprint(size, pose.heading)
        return { across: across * scale, deep: deep * scale }
    }
    // The square base turned as it stands reaches its side times |cos| + |sin| of its turn.
    const yaw = pose?.kind === 'star' ? pose.yaw : 0
    const side = PYRAMID_BASE[size] * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw))) * scale
    return { across: side, deep: side }
}

// Every pyramid where the board draws it, far ones first.
export function placePieces(
    state: HydratedGnosticaGameState,
    layout: CardLayout,
    view: BoardView
): PlacedPiece[] {
    return placeOnBoard(state.board, (pieceId) => pyramidColor(state, pieceId), layout, view)
}

// The same for any board, such as one from before a turn, with the colours given.
export function placeOnBoard(
    board: Board,
    colorOf: (pieceId: number) => PyramidColor,
    layout: CardLayout,
    view: BoardView
): PlacedPiece[] {
    const bySpace = new Map<string, Pyramid[]>()
    for (const pyramid of board.pyramids) {
        const key = spaceKey(pyramid)
        bySpace.set(key, [...(bySpace.get(key) ?? []), pyramid])
    }
    const placed: PlacedPiece[] = []
    for (const group of bySpace.values()) {
        const first = group[0]
        if (!first) continue
        const poses = group.map((pyramid) => poseOfFacing(tableFacing(layout, pyramid.facing)))
        const card = cardFootprint(layout, first)
        // Pyramids on wasteland have no card, and no coins to keep clear.
        const territory = board.territories.find(
            (candidate) => candidate.x === first.x && candidate.y === first.y
        )
        // A pyramid standing rises well past its foot on the tilted table; one lying on its side,
        // little.
        const rises = poses.map((pose) => (view.flat ? 0 : pose.kind === 'star' ? 1.3 : 0.45))
        const tips = poses.map((pose) =>
            pose.kind === 'ship'
                ? { x: Math.sin(pose.heading), y: Math.cos(pose.heading) }
                : undefined
        )
        const offsets = slotOffsets(
            card,
            group.map((pyramid, index) =>
                footprintOf(pieceSize(pyramid.id), poses[index], layout.pieceScale)
            ),
            territory
                ? {
                      clear: coinZone(
                          card,
                          coinSlots(territory.cardId).length,
                          coinEdge(view.tilt, coinLook.placedSize)
                      ),
                      // A minimal face names only the majors.
                      ...(!layout.plain || isMajor(territory.cardId)
                          ? { spare: nameZone(card) }
                          : {}),
                      rises,
                      tips,
                      // A lone pyramid standing aside from what tells its card's face.
                      ...(layout.dodge
                          ? {
                                dodge: dodgeZones(card, territory.cardId, layout.plain ?? false),
                                reach: layout.dodge
                            }
                          : {})
                  }
                : { rises, tips }
        )
        const centre = planCentre(layout, first)
        group.forEach((pyramid, index) => {
            const offset = offsets[index] ?? { x: 0, y: 0 }
            const plan = { x: centre.x + offset.x, y: centre.y + offset.y }
            placed.push({
                pyramid,
                at: onTable(view, plan.x, plan.y),
                depth: plan.y,
                color: colorOf(pyramid.id),
                pose: poses[index] ?? poseOfFacing(pyramid.facing)
            })
        })
    }
    return placed.toSorted((a, b) => b.depth - a.depth || a.at.x - b.at.x)
}

// What a lone pyramid stands aside from on a card's face (board/dodge.ts), where it lies on the
// card, each with its weight.
export function dodgeZones(
    card: Footprint,
    cardId: number,
    plain: boolean,
    circles?: readonly DodgeCircle[]
) {
    const upright = liesAcrossFootprint(card)
        ? { width: card.deep, height: card.across }
        : { width: card.across, height: card.deep }
    return faceDodgeBoxes(cardId, upright.width, upright.height, plain, circles).map(
        ({ weight, ...box }) => ({ ...faceZone(card, box), weight })
    )
}

function liesAcrossFootprint(card: Footprint): boolean {
    return card.across > card.deep
}
