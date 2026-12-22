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
import { type Footprint, type KeepOff, slotOffsetsNear } from './slots.js'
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

// Where each space's pyramids were last laid out, so a change to a space leaves them about where
// they stood (slotOffsetsNear) rather than laying it out afresh. A board shown records its
// layouts (`learn`); one only looked at, such as one from before a turn or a move's stop, reads
// them without changing what is kept. A position shown again, by Undo or in History View, is
// laid out as it was. Kept by the session, and the latest layout of each crowded card in `kept`
// (the browser's storage, for the game): each viewer's layouts follow what they have watched,
// and a reload lays each card out as it was, or, seen another way since (another coin size or
// face), near it.
export class LayoutMemory {
    // By what a space was laid out from (its setting's hash), its offsets.
    private readonly bySetting = new Map<string, Point[]>()
    // By space and the card's shape, the setting it was last laid out from and where each of its
    // pyramids stood.
    private readonly lastOn = new Map<string, { setting: string; at: Map<number, Point> }>()
    private saving = false

    constructor(private readonly kept?: LayoutStore) {
        for (const [on, setting, at] of readLayouts(kept?.load())) {
            const offsets = new Map(at.map(([id, x, y]) => [id, { x, y }]))
            this.lastOn.set(on, { setting, at: offsets })
            this.bySetting.set(setting, [...offsets.values()])
        }
    }

    offsets(
        space: string,
        ids: readonly number[],
        card: Footprint,
        pieces: readonly Footprint[],
        keepOff: KeepOff,
        learn: boolean
    ): Point[] {
        const setting = hashOf(
            JSON.stringify([
                space,
                ids,
                card.across,
                card.deep,
                pieces.map((piece) => [piece.across, piece.deep]),
                keepOff
            ])
        )
        const on = `${space}|${card.across}|${card.deep}`
        const known = this.bySetting.get(setting)
        if (known) {
            if (learn) this.learned(on, setting, ids, known)
            return known
        }
        const last = this.lastOn.get(on)?.at
        // A pyramid new to the space in place of one gone from it, as one grown, shrunk or
        // replaced is, starts where that one stood.
        const gone = last ? [...last.keys()].filter((id) => !ids.includes(id)) : []
        const previous = ids.map(
            (id) => last?.get(id) ?? (gone.length ? last?.get(gone.shift()!) : undefined)
        )
        const offsets = slotOffsetsNear(card, pieces, keepOff, previous)
        if (learn) {
            if (this.bySetting.size >= MOST_KEPT) this.bySetting.clear()
            this.bySetting.set(setting, offsets)
            this.learned(on, setting, ids, offsets)
        }
        return offsets
    }

    private learned(on: string, setting: string, ids: readonly number[], offsets: Point[]) {
        const was = this.lastOn.get(on)
        if (was?.setting === setting) return
        this.lastOn.set(on, { setting, at: byPiece(ids, offsets) })
        // Kept a moment later, once for all the spaces a change lays out.
        if (!this.kept || this.saving) return
        this.saving = true
        setTimeout(() => {
            this.saving = false
            this.kept?.save(JSON.stringify(this.latest()))
        }, 300)
    }

    // The latest layout of each card holding more than one pyramid, its offsets to a hundredth.
    private latest(): StoredLayout[] {
        const round = (value: number) => Math.round(value * 100) / 100
        return [...this.lastOn]
            .filter(([, { at }]) => at.size > 1)
            .slice(-MOST_STORED)
            .map(([on, { setting, at }]) => [
                on,
                setting,
                [...at].map(([id, { x, y }]) => [id, round(x), round(y)] as const)
            ])
    }
}
// Layouts kept: enough for a long game's worth of positions; and stored, more cards than a
// board holds.
const MOST_KEPT = 4000
const MOST_STORED = 200

// Where a session keeps its latest layouts between visits.
export type LayoutStore = { load: () => string | null | undefined; save: (text: string) => void }
type StoredLayout = readonly [
    on: string,
    setting: string,
    at: readonly (readonly [id: number, x: number, y: number])[]
]

// Browser storage can hold anything under the key; anything but stored layouts restores none.
export function readLayouts(stored: string | null | undefined): StoredLayout[] {
    if (!stored) return []
    try {
        const parsed: unknown = JSON.parse(stored)
        if (!Array.isArray(parsed)) return []
        return parsed.filter(
            (entry): entry is StoredLayout =>
                Array.isArray(entry) &&
                typeof entry[0] === 'string' &&
                typeof entry[1] === 'string' &&
                Array.isArray(entry[2]) &&
                entry[2].every(
                    (at: unknown) =>
                        Array.isArray(at) &&
                        at.length === 3 &&
                        at.every((n) => typeof n === 'number' && Number.isFinite(n))
                )
        )
    } catch {
        return []
    }
}

// A short hash of a space's setting (53 bits, cyrb53), as stored.
function hashOf(text: string): string {
    let h1 = 0xdeadbeef
    let h2 = 0x41c6ce57
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index)
        h1 = Math.imul(h1 ^ code, 2654435761)
        h2 = Math.imul(h2 ^ code, 1597334677)
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

function byPiece(ids: readonly number[], offsets: readonly Point[]): Map<number, Point> {
    return new Map(ids.map((id, index) => [id, offsets[index] ?? { x: 0, y: 0 }]))
}

// Whether a board's layouts are kept by `memory`, or only read.
export type Remembered = { memory: LayoutMemory; learn: boolean }

// Every pyramid where the board draws it, far ones first.
export function placePieces(
    state: HydratedGnosticaGameState,
    layout: CardLayout,
    view: BoardView,
    remembered?: Remembered
): PlacedPiece[] {
    return placeOnBoard(
        state.board,
        (pieceId) => pyramidColor(state, pieceId),
        layout,
        view,
        remembered
    )
}

// The same for any board, such as one from before a turn, with the colours given.
export function placeOnBoard(
    board: Board,
    colorOf: (pieceId: number) => PyramidColor,
    layout: CardLayout,
    view: BoardView,
    remembered?: Remembered
): PlacedPiece[] {
    const memory = remembered?.memory ?? new LayoutMemory()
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
        const keepOff: KeepOff = territory
            ? {
                  clear: coinZone(
                      card,
                      coinSlots(territory.cardId).length,
                      coinEdge(view.tilt, coinLook.placedSize)
                  ),
                  // A minimal face names only the majors.
                  ...(!layout.plain || isMajor(territory.cardId) ? { spare: nameZone(card) } : {}),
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
        const offsets = memory.offsets(
            spaceKey(first),
            group.map((pyramid) => pyramid.id),
            card,
            group.map((pyramid, index) =>
                footprintOf(pieceSize(pyramid.id), poses[index], layout.pieceScale)
            ),
            keepOff,
            remembered?.learn ?? false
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
