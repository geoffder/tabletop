import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assert, assertExists, Color, Hydratable } from '@tabletop/common'
import {
    BoardSize,
    Edge,
    geometryOf,
    isTurn,
    MOST_SQUARES,
    SIDES,
    Square,
    type Geometry,
    type Side
} from './geometry.js'

export type PawnColor = Type.Static<typeof PawnColor>
export const PawnColor = Type.Union([Type.Literal(Color.White), Type.Literal(Color.Orange)])

// White moves first.
export const COLORS = [Color.White, Color.Orange] as const

// A full set; a handicapped player leaves some of theirs in the box.
export const PAWNS_PER_COLOR = 7
export const PAWN_COUNT = PAWNS_PER_COLOR * COLORS.length
export const FEWEST_PAWNS = 5

// The grooves of the largest board, more than any game can fill.
const MOST_FENCES = 2 * 11 * 10

// Pawns 0–6 are White's and 7–13 Orange's.
export type PawnId = Type.Static<typeof PawnId>
export const PawnId = Type.Integer({ minimum: 0, maximum: PAWN_COUNT - 1 })

export type Pawn = Type.Static<typeof Pawn>
export const Pawn = Type.Object({ id: PawnId, square: Square })

// A fence's id is its place in the order built; a fence never moves.
export type Fence = Type.Static<typeof Fence>
export const Fence = Type.Object({
    id: Type.Integer({ minimum: 0, maximum: MOST_FENCES - 1 }),
    edge: Edge
})

export type FendoBoard = Type.Static<typeof FendoBoard>
export const FendoBoard = Type.Object({
    size: BoardSize,
    pawns: Type.Array(Pawn, { minItems: COLORS.length, maxItems: PAWN_COUNT }),
    fences: Type.Array(Fence, { maxItems: MOST_FENCES })
})

export function pawnColor(id: PawnId): PawnColor {
    return id < PAWNS_PER_COLOR ? Color.White : Color.Orange
}

export function pawnIdsOf(color: PawnColor, count: number): PawnId[] {
    const first = color === Color.White ? 0 : PAWNS_PER_COLOR
    return Array.from({ length: count }, (_, index) => first + index)
}

export function otherColor(color: PawnColor): PawnColor {
    return color === Color.White ? Color.Orange : Color.White
}

// Squares joined across grooves without a fence. An area holding one pawn is closed and belongs
// to that pawn's colour; the one holding more is the open area. There are never empty areas.
export type Area = {
    squares: Square[]
    pawnIds: PawnId[]
}

export type Territory = Record<PawnColor, number>

// One straight run with at most one right-angle turn, as a pawn moves and as a new pawn is
// placed: the squares passed over, the last one where it stops.
export type Path = Square[]

const NO_PAWN = 255

type Derived = {
    pawnAt: Uint8Array
    fenced: Uint8Array
    areas?: Area[]
    areaOf?: Int16Array
}

const derived = new WeakMap<HydratedFendoBoard, Derived>()

const FendoBoardValidator = Compile(FendoBoard)

export class HydratedFendoBoard extends Hydratable<typeof FendoBoard> implements FendoBoard {
    declare size: BoardSize
    declare pawns: Pawn[]
    declare fences: Fence[]

    constructor(data: FendoBoard) {
        super(data, FendoBoardValidator)
    }

    get geometry(): Geometry {
        return geometryOf(this.size)
    }

    pawn(id: PawnId): Pawn {
        const pawn = this.pawns.find((candidate) => candidate.id === id)
        assertExists(pawn, `Pawn ${id} is not on the board`)
        return pawn
    }

    hasPawn(id: number): boolean {
        return this.pawns.some((pawn) => pawn.id === id)
    }

    pawnAt(square: Square): Pawn | undefined {
        const id = this.derived().pawnAt[square]
        return id === NO_PAWN ? undefined : this.pawn(id)
    }

    pawnsOf(color: PawnColor): Pawn[] {
        return this.pawns.filter((pawn) => pawnColor(pawn.id) === color)
    }

    isEmpty(square: number): boolean {
        return this.geometry.isSquare(square) && this.derived().pawnAt[square] === NO_PAWN
    }

    isFenced(edge: Edge): boolean {
        return this.derived().fenced[edge] === 1
    }

    // The pawns of a colour still to come into play, of the `count` that colour plays with.
    reserveOf(color: PawnColor, count: number): PawnId[] {
        return pawnIdsOf(color, count).filter((id) => !this.hasPawn(id))
    }

    areas(): Area[] {
        return this.areaState().areas
    }

    areaOf(square: Square): Area {
        const { areas, areaOf } = this.areaState()
        return areas[areaOf[square]]
    }

    openArea(): Area | undefined {
        return this.areas().find((area) => area.pawnIds.length > 1)
    }

    inOpenArea(pawnId: PawnId): boolean {
        return this.areaOf(this.pawn(pawnId).square).pawnIds.length > 1
    }

    territory(): Territory {
        const territory: Territory = { [Color.White]: 0, [Color.Orange]: 0 }
        for (const area of this.areas()) {
            if (area.pawnIds.length === 1) {
                territory[pawnColor(area.pawnIds[0])] += area.squares.length
            }
        }
        return territory
    }

    // Every square a pawn standing on `from` reaches in one move.
    reachFrom(from: Square): Square[] {
        const squares = new Set<Square>()
        for (const path of this.pathsFrom(from)) squares.add(path[path.length - 1])
        return [...squares].sort((a, b) => a - b)
    }

    // A way a pawn on `from` moves to `to`, if it can. A square off its lines can have two, one
    // turning at each corner; the first found is as good as the other.
    pathTo(from: Square, to: number): Path | undefined {
        for (const path of this.pathsFrom(from)) {
            if (path[path.length - 1] === to) return path
        }
        return undefined
    }

    // The grooves round `square` a fence may go in, were the pawn on `from` standing there.
    legalFences(square: Square, from: Square = square): Edge[] {
        return [...this.legalFencesFrom(square, from)]
    }

    canFence(square: Square, from: Square, edge: number): boolean {
        if (!this.geometry.isEdge(edge)) return false
        for (const legal of this.legalFencesFrom(square, from)) {
            if (legal === edge) return true
        }
        return false
    }

    // A pawn may move to a square only if a fence can then be built beside it.
    moveTargets(pawnId: PawnId): Square[] {
        const from = this.pawn(pawnId).square
        return this.reachFrom(from).filter((to) => !this.legalFencesFrom(to, from).next().done)
    }

    // A pawn may be chosen to build, moved or not, if any fence can follow.
    canBuildWith(pawnId: PawnId): boolean {
        if (!this.inOpenArea(pawnId)) return false
        const from = this.pawn(pawnId).square
        if (!this.legalFencesFrom(from, from).next().done) return true
        return this.reachFrom(from).some((to) => !this.legalFencesFrom(to, from).next().done)
    }

    // The empty squares a new pawn of this colour may be placed on: one move from one of its
    // pawns in the open area.
    placements(color: PawnColor): Square[] {
        const squares = new Set<Square>()
        for (const pawn of this.pawnsOf(color)) {
            if (!this.inOpenArea(pawn.id)) continue
            for (const square of this.reachFrom(pawn.square)) squares.add(square)
        }
        return [...squares].sort((a, b) => a - b)
    }

    movePawn(pawnId: PawnId, to: Square): Square {
        const pawn = this.pawn(pawnId)
        assert(this.pathTo(pawn.square, to) !== undefined, `Pawn ${pawnId} cannot reach ${to}`)
        const from = pawn.square
        pawn.square = to
        this.changed()
        return from
    }

    placePawn(pawnId: PawnId, to: Square) {
        assert(!this.hasPawn(pawnId), `Pawn ${pawnId} is already in play`)
        assert(this.isEmpty(to), `${to} is not an empty square`)
        this.pawns.push({ id: pawnId, square: to })
        this.changed()
    }

    buildFence(pawnId: PawnId, edge: Edge): Fence {
        const square = this.pawn(pawnId).square
        assert(this.canFence(square, square, edge), `No fence may go in ${edge}`)
        const fence = { id: this.fences.length, edge }
        this.fences.push(fence)
        this.changed()
        return fence
    }

    private *pathsFrom(from: Square): Generator<Path> {
        for (const first of SIDES) {
            const leg: Square[] = []
            for (let square = this.stepFrom(from, first); square !== undefined;) {
                leg.push(square)
                yield [...leg]
                for (const second of SIDES) {
                    if (!isTurn(first, second)) continue
                    const turn = [...leg]
                    for (
                        let next = this.stepFrom(square, second);
                        next !== undefined;
                        next = this.stepFrom(next, second)
                    ) {
                        turn.push(next)
                        yield [...turn]
                    }
                }
                square = this.stepFrom(square, first)
            }
        }
    }

    // The neighbouring square across an unfenced groove, if it is empty.
    private stepFrom(square: Square, side: Side): Square | undefined {
        const edge = this.geometry.edgeOn(square, side)
        if (edge === undefined || this.isFenced(edge)) return undefined
        const next = this.geometry.neighbor(square, side)
        return next !== undefined && this.isEmpty(next) ? next : undefined
    }

    // A fence that divides an area must leave exactly one pawn on one side of it: never an empty
    // area, nor two areas each holding several pawns.
    private *legalFencesFrom(square: Square, from: Square): Generator<Edge> {
        const { pawnAt, fenced } = this.derived()
        const occupied = (cell: Square) =>
            cell === square || (cell !== from && pawnAt[cell] !== NO_PAWN)
        for (const edge of this.geometry.edgesAround(square)) {
            if (fenced[edge]) continue
            const [a, b] = this.geometry.squaresOf(edge)
            const sideA = this.reachWithout(a, edge, b, occupied)
            if (sideA === undefined) {
                yield edge
                continue
            }
            const sideB = this.reachWithout(b, edge, a, occupied)
            assertExists(sideB, 'A groove that parts an area parts it both ways')
            if (Math.min(sideA, sideB) === 1) yield edge
        }
    }

    // The pawns in the area round `start` once `edge` is fenced, or undefined if `target` is
    // still in it, so that the fence divides nothing.
    private reachWithout(
        start: Square,
        edge: Edge,
        target: Square,
        occupied: (square: Square) => boolean
    ): number | undefined {
        const { fenced } = this.derived()
        const seen = new Uint8Array(this.geometry.squareCount)
        seen[start] = 1
        const frontier = [start]
        let pawns = 0
        for (let square = frontier.pop(); square !== undefined; square = frontier.pop()) {
            if (occupied(square)) pawns += 1
            for (const side of SIDES) {
                const groove = this.geometry.edgeOn(square, side)
                if (groove === undefined || groove === edge || fenced[groove]) continue
                const next = this.geometry.neighbor(square, side)
                assertExists(next, 'A groove has a square on each side')
                if (next === target) return undefined
                if (!seen[next]) {
                    seen[next] = 1
                    frontier.push(next)
                }
            }
        }
        return pawns
    }

    private changed() {
        derived.delete(this)
    }

    private derived(): Derived {
        let state = derived.get(this)
        if (state === undefined) {
            const pawnAt = new Uint8Array(MOST_SQUARES).fill(NO_PAWN)
            for (const pawn of this.pawns) pawnAt[pawn.square] = pawn.id
            const fenced = new Uint8Array(2 * MOST_SQUARES)
            for (const fence of this.fences) fenced[fence.edge] = 1
            state = { pawnAt, fenced }
            derived.set(this, state)
        }
        return state
    }

    private areaState(): { areas: Area[]; areaOf: Int16Array } {
        const state = this.derived()
        if (state.areas === undefined || state.areaOf === undefined) {
            const { areas, areaOf } = this.findAreas(state)
            state.areas = areas
            state.areaOf = areaOf
        }
        return { areas: state.areas, areaOf: state.areaOf }
    }

    private findAreas({ pawnAt, fenced }: Derived): { areas: Area[]; areaOf: Int16Array } {
        const areaOf = new Int16Array(this.geometry.squareCount).fill(-1)
        const areas: Area[] = []
        for (const start of this.geometry.squares) {
            if (areaOf[start] !== -1) continue
            const area: Area = { squares: [], pawnIds: [] }
            areaOf[start] = areas.length
            const frontier = [start]
            for (let square = frontier.pop(); square !== undefined; square = frontier.pop()) {
                area.squares.push(square)
                if (pawnAt[square] !== NO_PAWN) area.pawnIds.push(pawnAt[square])
                for (const side of SIDES) {
                    const edge = this.geometry.edgeOn(square, side)
                    if (edge === undefined || fenced[edge]) continue
                    const next = this.geometry.neighbor(square, side)
                    if (next !== undefined && areaOf[next] === -1) {
                        areaOf[next] = areas.length
                        frontier.push(next)
                    }
                }
            }
            area.squares.sort((a, b) => a - b)
            area.pawnIds.sort((a, b) => a - b)
            areas.push(area)
        }
        return { areas, areaOf }
    }
}
