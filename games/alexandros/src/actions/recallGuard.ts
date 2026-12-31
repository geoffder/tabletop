import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction } from '@tabletop/common'
import { SpaceId } from '../model/geometry.js'
import { GuardId } from '../model/playerState.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

export type RecallGuardMetadata = Type.Static<typeof RecallGuardMetadata>
export const RecallGuardMetadata = Type.Object({
    spaceId: SpaceId
})

export type RecallGuard = Type.Static<typeof RecallGuard>
export const RecallGuard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.RecallGuard),
            playerId: Type.String(),
            guardId: GuardId,
            metadata: Type.Optional(RecallGuardMetadata)
        })
    ])
)

export const RecallGuardValidator = Compile(RecallGuard)

export function isRecallGuard(action?: GameAction): action is RecallGuard {
    return action?.type === ActionType.RecallGuard
}

export class HydratedRecallGuard
    extends HydratableAction<typeof RecallGuard>
    implements RecallGuard
{
    declare type: ActionType.RecallGuard
    declare playerId: string
    declare guardId: number
    declare metadata?: RecallGuardMetadata

    constructor(data: RecallGuard) {
        super(data, RecallGuardValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return state.getPlayerState(this.playerId).guards.some((guard) => guard.id === this.guardId)
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid RecallGuard action')
        const player = state.getPlayerState(this.playerId)
        const recalled = player.guards.find((guard) => guard.id === this.guardId)
        assertExists(recalled, 'A valid recall names a guard on the map')
        player.guards = player.guards.filter((guard) => guard !== recalled)
        this.metadata = { spaceId: recalled.spaceId }
    }
}
