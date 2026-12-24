import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'

export type SkipCapMetadata = Type.Static<typeof SkipCapMetadata>
export const SkipCapMetadata = Type.Object({ passedPlayerId: Type.Optional(Type.String()) })

export type SkipCap = Type.Static<typeof SkipCap>
export const SkipCap = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.SkipCap),
            playerId: Type.String(),
            metadata: Type.Optional(SkipCapMetadata)
        })
    ])
)

export const SkipCapValidator = Compile(SkipCap)

export function isSkipCap(action?: GameAction): action is SkipCap {
    return action?.type === ActionType.SkipCap
}

export class HydratedSkipCap extends HydratableAction<typeof SkipCap> implements SkipCap {
    declare type: ActionType.SkipCap
    declare playerId: string
    declare metadata?: SkipCapMetadata

    constructor(data: SkipCap) {
        super(data, SkipCapValidator)
    }

    apply(_state: HydratedAlienCityGameState, _context?: MachineContext) {
        this.metadata = {}
    }
}
