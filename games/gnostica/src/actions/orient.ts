import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { Facing, FactionId, PieceId, pieceFaction } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

export type OrientMetadata = Type.Static<typeof OrientMetadata>
export const OrientMetadata = Type.Object({ from: Type.Enum(Facing) })

// A turn's option: turn one of your pyramids to point another way.
export type Orient = Type.Static<typeof Orient>
export const Orient = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Orient),
            playerId: Type.String(),
            factionId: FactionId,
            pieceId: PieceId,
            facing: Type.Enum(Facing),
            metadata: Type.Optional(OrientMetadata)
        })
    ])
)

export const OrientValidator = Compile(Orient)

export function isOrient(action?: GameAction): action is Orient {
    return action?.type === ActionType.Orient
}

export class HydratedOrient extends HydratableAction<typeof Orient> implements Orient {
    declare type: ActionType.Orient
    declare playerId: string
    declare factionId: number
    declare pieceId: number
    declare facing: Facing
    declare metadata?: OrientMetadata

    constructor(data: Orient) {
        super(data, OrientValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        if (pieceFaction(this.pieceId) !== this.factionId) return false
        const piece = state.board.pyramid(this.pieceId)
        return piece !== undefined && piece.facing !== this.facing
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid Orient action')
        const piece = state.board.requirePyramid(this.pieceId)
        this.metadata = { from: piece.facing }
        piece.facing = this.facing
        state.currentTurn().optionTaken = true
    }
}
