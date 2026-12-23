import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedFendoGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { Fence, PawnId } from '../model/board.js'
import { Edge } from '../model/geometry.js'
import { GameEnding } from '../model/ending.js'

// An area the fence closed off, and the pawn that holds it.
export type ClosedArea = Type.Static<typeof ClosedArea>
export const ClosedArea = Type.Object({
    pawnId: PawnId,
    squares: Type.Integer({ minimum: 1 })
})

export type BuildFenceMetadata = Type.Static<typeof BuildFenceMetadata>
export const BuildFenceMetadata = Type.Object({
    fence: Fence,
    closed: Type.Array(ClosedArea, { maxItems: 2 }),
    // The opponent had no action, so the builder moves again.
    passedPlayerId: Type.Optional(Type.String()),
    ending: Type.Optional(GameEnding)
})

// A fence that parts nothing leaves one area round both its squares and closes nothing; one that
// parts an area closes each side left with a single pawn.
function closedBy(state: HydratedFendoGameState, edge: Edge): ClosedArea[] {
    const sides = state.board.geometry.squaresOf(edge).map((square) => state.board.areaOf(square))
    if (sides[0] === sides[1]) return []
    return sides.flatMap((area) =>
        area.pawnIds.length === 1 ? [{ pawnId: area.pawnIds[0], squares: area.squares.length }] : []
    )
}

export type BuildFence = Type.Static<typeof BuildFence>
export const BuildFence = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildFence),
            playerId: Type.String(),
            pawnId: PawnId,
            edge: Edge,
            metadata: Type.Optional(BuildFenceMetadata)
        })
    ])
)

export const BuildFenceValidator = Compile(BuildFence)

export function isBuildFence(action?: GameAction): action is BuildFence {
    return action?.type === ActionType.BuildFence
}

export class HydratedBuildFence extends HydratableAction<typeof BuildFence> implements BuildFence {
    declare type: ActionType.BuildFence
    declare playerId: string
    declare pawnId: PawnId
    declare edge: Edge
    declare metadata?: BuildFenceMetadata

    constructor(data: BuildFence) {
        super(data, BuildFenceValidator)
    }

    apply(state: HydratedFendoGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid BuildFence action')
        }
        const fence = state.buildFence(this.playerId, this.pawnId, this.edge)
        this.metadata = { fence: structuredClone(fence), closed: closedBy(state, this.edge) }
    }

    isValid(state: HydratedFendoGameState): boolean {
        return state.canBuild(this.playerId, this.pawnId, this.edge)
    }
}
