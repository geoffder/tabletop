import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { FactionCounts } from '../model/factions.js'
import { Region } from '../model/map.js'
import { Outcome } from '../model/struggles.js'

export type ResolveStruggleMetadata = Type.Static<typeof ResolveStruggleMetadata>
export const ResolveStruggleMetadata = Type.Object({
    region: Type.Enum(Region),
    outcome: Outcome,
    // Who stood there.
    counts: FactionCounts
})

// Everyone has passed, so the contested region goes to the faction with the most followers there.
export type ResolveStruggle = Type.Static<typeof ResolveStruggle>
export const ResolveStruggle = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.ResolveStruggle),
            metadata: Type.Optional(ResolveStruggleMetadata)
        })
    ])
)

export const ResolveStruggleValidator = Compile(ResolveStruggle)

export function isResolveStruggle(action?: GameAction): action is ResolveStruggle {
    return action?.type === ActionType.ResolveStruggle
}

export class HydratedResolveStruggle
    extends HydratableAction<typeof ResolveStruggle>
    implements ResolveStruggle
{
    declare type: ActionType.ResolveStruggle
    declare metadata?: ResolveStruggleMetadata

    constructor(data: ResolveStruggle) {
        super(data, ResolveStruggleValidator)
    }

    apply(state: HydratedKingIsDeadGameState) {
        this.metadata = state.resolveStruggle()
    }
}
