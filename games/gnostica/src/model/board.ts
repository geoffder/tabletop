import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, Hydratable } from '@tabletop/common'
import { CardId, cardValue } from './cards.js'
import { DIRECTIONS, Facing, PieceId, pieceFaction } from './pyramids.js'

export const COORDINATE_LIMIT = 100
export const SPACE_LIMIT = 3

export const Coordinate = Type.Integer({ minimum: -COORDINATE_LIMIT, maximum: COORDINATE_LIMIT })

export type Space = Type.Static<typeof Space>
export const Space = Type.Object({ x: Coordinate, y: Coordinate })

export type Territory = Type.Static<typeof Territory>
export const Territory = Type.Object({ x: Coordinate, y: Coordinate, cardId: CardId })

export type Pyramid = Type.Static<typeof Pyramid>
export const Pyramid = Type.Object({
    id: PieceId,
    x: Coordinate,
    y: Coordinate,
    facing: Type.Enum(Facing)
})

export type Board = Type.Static<typeof Board>
export const Board = Type.Object({
    territories: Type.Array(Territory),
    // In the order they came onto the board.
    pyramids: Type.Array(Pyramid)
})

const BoardValidator = Compile(Board)

export enum SpaceKind {
    Territory = 'territory',
    Wasteland = 'wasteland',
    Void = 'void'
}

export function isCoordinate(value: number): boolean {
    return Number.isInteger(value) && Math.abs(value) <= COORDINATE_LIMIT
}

export function isSpace(space: Space): boolean {
    return isCoordinate(space.x) && isCoordinate(space.y)
}

export function sameSpace(a: Space, b: Space): boolean {
    return a.x === b.x && a.y === b.y
}

export function spaceKey(space: Space): number {
    return (space.x + COORDINATE_LIMIT) * (2 * COORDINATE_LIMIT + 1) + space.y + COORDINATE_LIMIT
}

const OFFSETS: Record<Exclude<Facing, Facing.Up>, Space> = {
    [Facing.North]: { x: 0, y: -1 },
    [Facing.East]: { x: 1, y: 0 },
    [Facing.South]: { x: 0, y: 1 },
    [Facing.West]: { x: -1, y: 0 }
}

export function stepFrom(space: Space, facing: Exclude<Facing, Facing.Up>, distance = 1): Space {
    const offset = OFFSETS[facing]
    return { x: space.x + offset.x * distance, y: space.y + offset.y * distance }
}

export function neighbours(space: Space): Space[] {
    return DIRECTIONS.map((direction) => stepFrom(space, direction))
}

// The space a pyramid acts on: its own when it points up, otherwise the next one along.
export function targetSpaceOf(pyramid: Pyramid): Space {
    return pyramid.facing === Facing.Up
        ? { x: pyramid.x, y: pyramid.y }
        : stepFrom(pyramid, pyramid.facing)
}

export class HydratedBoard extends Hydratable<typeof Board> implements Board {
    declare territories: Territory[]
    declare pyramids: Pyramid[]

    constructor(data: Board) {
        super(data, BoardValidator)
    }

    territoryAt(space: Space): Territory | undefined {
        return this.territories.find((territory) => sameSpace(territory, space))
    }

    pyramid(pieceId: number): Pyramid | undefined {
        return this.pyramids.find((pyramid) => pyramid.id === pieceId)
    }

    requirePyramid(pieceId: number): Pyramid {
        const pyramid = this.pyramid(pieceId)
        assertExists(pyramid, `Pyramid ${pieceId} is on the board`)
        return pyramid
    }

    pyramidsAt(space: Space): Pyramid[] {
        return this.pyramids.filter((pyramid) => sameSpace(pyramid, space))
    }

    countAt(space: Space): number {
        return this.pyramidsAt(space).length
    }

    hasTerritoryNextTo(space: Space, lifted?: Space): boolean {
        return neighbours(space).some((neighbour) => {
            if (lifted && sameSpace(neighbour, lifted)) return false
            return this.territoryAt(neighbour) !== undefined
        })
    }

    // With `lifted`, as if the territory there had been picked up.
    kindOf(space: Space, lifted?: Space): SpaceKind {
        if (!isSpace(space)) return SpaceKind.Void
        const onLifted = lifted !== undefined && sameSpace(space, lifted)
        if (!onLifted && this.territoryAt(space)) return SpaceKind.Territory
        return this.hasTerritoryNextTo(space, lifted) ? SpaceKind.Wasteland : SpaceKind.Void
    }

    isOnBoard(space: Space): boolean {
        return this.kindOf(space) !== SpaceKind.Void
    }

    hasEnemyOf(factionId: number, space: Space, areEnemies: (a: number, b: number) => boolean) {
        return this.pyramidsAt(space).some((pyramid) =>
            areEnemies(factionId, pieceFaction(pyramid.id))
        )
    }

    piecesOf(factionId: number): Pyramid[] {
        return this.pyramids.filter((pyramid) => pieceFaction(pyramid.id) === factionId)
    }

    // Pyramids standing where nothing is next to a territory: they go back to their stashes.
    piecesInVoid(): Pyramid[] {
        return this.pyramids.filter((pyramid) => this.kindOf(pyramid) === SpaceKind.Void)
    }

    removePyramid(pieceId: number): Pyramid {
        const index = this.pyramids.findIndex((pyramid) => pyramid.id === pieceId)
        if (index < 0) throw Error(`Pyramid ${pieceId} is not on the board`)
        const [removed] = this.pyramids.splice(index, 1)
        assertExists(removed, 'A removed pyramid')
        return removed
    }

    // A pyramid swapped for another keeps its place in the order and its spot.
    swapPyramid(pieceId: number, replacement: Pyramid) {
        const index = this.pyramids.findIndex((pyramid) => pyramid.id === pieceId)
        if (index < 0) throw Error(`Pyramid ${pieceId} is not on the board`)
        this.pyramids[index] = replacement
    }

    removeTerritory(space: Space): Territory {
        const index = this.territories.findIndex((territory) => sameSpace(territory, space))
        if (index < 0) throw Error(`No territory at ${space.x},${space.y}`)
        const [removed] = this.territories.splice(index, 1)
        assertExists(removed, 'A removed territory')
        return removed
    }

    // The colour scoring a space: the only colour with pyramids on it.
    holderOf(space: Space): number | undefined {
        const factions = new Set(this.pyramidsAt(space).map((pyramid) => pieceFaction(pyramid.id)))
        if (factions.size !== 1) return undefined
        return [...factions][0]
    }

    scoreOf(factionId: number): number {
        return this.territories
            .filter((territory) => this.holderOf(territory) === factionId)
            .reduce((total, territory) => total + cardValue(territory.cardId), 0)
    }
}
