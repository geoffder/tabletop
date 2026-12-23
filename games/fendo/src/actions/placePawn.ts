import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedFendoGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { PawnId } from '../model/board.js'
import { Square } from '../model/geometry.js'

export type PlacePawnMetadata = Type.Static<typeof PlacePawnMetadata>
export const PlacePawnMetadata = Type.Object({
    pawnId: PawnId,
    // The opponent had no action, so the placer moves again.
    passedPlayerId: Type.Optional(Type.String())
})

export type PlacePawn = Type.Static<typeof PlacePawn>
export const PlacePawn = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlacePawn),
            playerId: Type.String(),
            to: Square,
            metadata: Type.Optional(PlacePawnMetadata)
        })
    ])
)

export const PlacePawnValidator = Compile(PlacePawn)

export function isPlacePawn(action?: GameAction): action is PlacePawn {
    return action?.type === ActionType.PlacePawn
}

export class HydratedPlacePawn extends HydratableAction<typeof PlacePawn> implements PlacePawn {
    declare type: ActionType.PlacePawn
    declare playerId: string
    declare to: Square
    declare metadata?: PlacePawnMetadata

    constructor(data: PlacePawn) {
        super(data, PlacePawnValidator)
    }

    apply(state: HydratedFendoGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid PlacePawn action')
        }
        this.metadata = { pawnId: state.placePawn(this.playerId, this.to) }
    }

    isValid(state: HydratedFendoGameState): boolean {
        return state.builderId === undefined && state.canPlace(this.playerId, this.to)
    }
}
