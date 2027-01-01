import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { FollowerId } from '../model/factions.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { Region } from '../model/map.js'

export type SummonFollowerMetadata = Type.Static<typeof SummonFollowerMetadata>
export const SummonFollowerMetadata = Type.Object({ region: Type.Enum(Region) })

// A follower from any region joins the court of the player who has just played a card.
export type SummonFollower = Type.Static<typeof SummonFollower>
export const SummonFollower = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.SummonFollower),
            playerId: Type.String(),
            followerId: FollowerId,
            metadata: Type.Optional(SummonFollowerMetadata)
        })
    ])
)

export const SummonFollowerValidator = Compile(SummonFollower)

export function isSummonFollower(action?: GameAction): action is SummonFollower {
    return action?.type === ActionType.SummonFollower
}

export class HydratedSummonFollower
    extends HydratableAction<typeof SummonFollower>
    implements SummonFollower
{
    declare type: ActionType.SummonFollower
    declare playerId: string
    declare followerId: FollowerId
    declare metadata?: SummonFollowerMetadata

    constructor(data: SummonFollower) {
        super(data, SummonFollowerValidator)
    }

    isValid(state: HydratedKingIsDeadGameState): boolean {
        return state.regionOf(this.followerId) !== undefined
    }

    apply(state: HydratedKingIsDeadGameState) {
        if (!this.isValid(state)) throw Error('Invalid SummonFollower action')
        this.metadata = { region: state.summon(this.playerId, this.followerId) }
    }
}
