import type { GameAction } from '@tabletop/common'
import { isMarch, isOccupy, type LineId, type PointId, type SpaceId } from '@tabletop/alexandros'

export type LastTurn = {
    walls: readonly LineId[]
    from?: PointId
    guards: readonly SpaceId[]
}

// What the latest turn on screen changed on the map: the walls of its march and the guards posted
// after it.
export function lastTurn(actions: readonly GameAction[]): LastTurn {
    const guards: SpaceId[] = []
    for (const action of actions.toReversed()) {
        if (isOccupy(action)) guards.push(...action.guardSpaceIds)
        if (isMarch(action)) {
            return { walls: action.metadata?.built ?? [], from: action.route[0], guards }
        }
    }
    return { walls: [], guards }
}
