import type { GameAction } from '@tabletop/common'
import { isBuild, isCapTower, type Lot, type StructureId } from '@tabletop/alien-city'

export type LastTurn = { built?: Lot; capped?: StructureId }

// What the latest turn on screen did: the lot it built on and the tower it capped, read from the
// actions that led to the state shown.
export function lastTurn(actions: readonly GameAction[]): LastTurn {
    const turn: LastTurn = {}
    for (let index = actions.length - 1; index >= 0; index--) {
        const action = actions[index]
        if (isCapTower(action)) {
            if (turn.capped !== undefined) break
            turn.capped = action.towerId
        } else if (isBuild(action)) {
            turn.built = action.lot
            break
        }
    }
    return turn
}
