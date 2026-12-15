import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { Coordinate, SpaceKind } from '../model/board.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { Facing, FactionId, PieceId, PyramidSize } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

export type PlacePyramidMetadata = Type.Static<typeof PlacePyramidMetadata>
export const PlacePyramidMetadata = Type.Object({ pieceId: PieceId })

// With no pyramids on the board, the only option: a small pyramid on any empty space.
export type PlacePyramid = Type.Static<typeof PlacePyramid>
export const PlacePyramid = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlacePyramid),
            playerId: Type.String(),
            factionId: FactionId,
            x: Coordinate,
            y: Coordinate,
            facing: Type.Enum(Facing),
            metadata: Type.Optional(PlacePyramidMetadata)
        })
    ])
)

export const PlacePyramidValidator = Compile(PlacePyramid)

export function isPlacePyramid(action?: GameAction): action is PlacePyramid {
    return action?.type === ActionType.PlacePyramid
}

export class HydratedPlacePyramid
    extends HydratableAction<typeof PlacePyramid>
    implements PlacePyramid
{
    declare type: ActionType.PlacePyramid
    declare playerId: string
    declare factionId: number
    declare x: number
    declare y: number
    declare facing: Facing
    declare metadata?: PlacePyramidMetadata

    constructor(data: PlacePyramid) {
        super(data, PlacePyramidValidator)
    }

    static canPlaceAt(state: HydratedGnosticaGameState, x: number, y: number): boolean {
        const space = { x, y }
        return state.board.kindOf(space) !== SpaceKind.Void && state.board.countAt(space) === 0
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        if (state.hasPyramids(this.factionId)) return false
        if (state.freePiece(this.factionId, PyramidSize.Small) === undefined) return false
        return HydratedPlacePyramid.canPlaceAt(state, this.x, this.y)
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid PlacePyramid action')
        const pieceId = state.freePiece(this.factionId, PyramidSize.Small)
        if (pieceId === undefined) throw Error('No small pyramid is left')
        state.board.pyramids.push({ id: pieceId, x: this.x, y: this.y, facing: this.facing })
        state.currentTurn().optionTaken = true
        this.metadata = { pieceId }
    }
}
