import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    Coordinate,
    HydratedPyramidBoard,
    OrientedPyramidSchema,
    type PyramidStock,
    type Space
} from '@tabletop/card-territory'
import { CardId, cardValue } from './cards.js'
import { PieceId, pieceFaction, STOCK } from './pyramids.js'

export {
    Coordinate,
    COORDINATE_LIMIT,
    isCoordinate,
    isSpace,
    neighbours,
    sameSpace,
    Space,
    SpaceKind,
    spaceKey,
    stepFrom,
    targetSpaceOf
} from '@tabletop/card-territory'

export const SPACE_LIMIT = 3

export type Territory = Type.Static<typeof Territory>
export const Territory = Type.Object({ x: Coordinate, y: Coordinate, cardId: CardId })

export type Pyramid = Type.Static<typeof Pyramid>
export const Pyramid = OrientedPyramidSchema(PieceId)

export type Board = Type.Static<typeof Board>
export const Board = Type.Object({
    territories: Type.Array(Territory),
    // In the order they came onto the board.
    pyramids: Type.Array(Pyramid)
})

const BoardValidator = Compile(Board)

export class HydratedBoard extends HydratedPyramidBoard<typeof Board, Territory, Pyramid> {
    constructor(data: Board) {
        super(data, BoardValidator)
    }

    protected get stock(): PyramidStock {
        return STOCK
    }

    hasEnemyOf(factionId: number, space: Space, areEnemies: (a: number, b: number) => boolean) {
        return this.pyramidsAt(space).some((pyramid) =>
            areEnemies(factionId, pieceFaction(pyramid.id))
        )
    }

    scoreOf(factionId: number): number {
        return this.territories
            .filter((territory) => this.holderOf(territory) === factionId)
            .reduce((total, territory) => total + cardValue(territory.cardId), 0)
    }
}
