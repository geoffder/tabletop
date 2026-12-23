import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedFendoGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { PawnId } from '../model/board.js'
import { Square } from '../model/geometry.js'

export type MovePawnMetadata = Type.Static<typeof MovePawnMetadata>
export const MovePawnMetadata = Type.Object({ from: Square })

export type MovePawn = Type.Static<typeof MovePawn>
export const MovePawn = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.MovePawn),
            playerId: Type.String(),
            pawnId: PawnId,
            to: Square,
            metadata: Type.Optional(MovePawnMetadata)
        })
    ])
)

export const MovePawnValidator = Compile(MovePawn)

export function isMovePawn(action?: GameAction): action is MovePawn {
    return action?.type === ActionType.MovePawn
}

export class HydratedMovePawn extends HydratableAction<typeof MovePawn> implements MovePawn {
    declare type: ActionType.MovePawn
    declare playerId: string
    declare pawnId: PawnId
    declare to: Square
    declare metadata?: MovePawnMetadata

    constructor(data: MovePawn) {
        super(data, MovePawnValidator)
    }

    apply(state: HydratedFendoGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid MovePawn action')
        }
        const from = state.movePawn(this.playerId, this.pawnId, this.to)
        this.metadata = { from }
    }

    isValid(state: HydratedFendoGameState): boolean {
        return state.builderId === undefined && state.canMove(this.playerId, this.pawnId, this.to)
    }
}
