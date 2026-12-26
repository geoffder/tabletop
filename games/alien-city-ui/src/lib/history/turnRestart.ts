import { ActionSource, playerUndoRestriction, type GameAction } from '@tabletop/common'
import { isBuild } from '@tabletop/alien-city'

export type TurnRestart = { target: GameAction; undoneCount: number }

// A turn is a build and the cap or skip after it. Restart turn takes back the whole of it once the
// cap or skip has been played, which is more than Undo would. `latest` is the action a press of
// Undo takes back, and `reach` the place in `actions` from which Undo may take back at all: a turn
// that began before it is not restarted in part.
export function turnRestart(
    actions: readonly GameAction[],
    reach: number,
    latest: GameAction | undefined
): TurnRestart | undefined {
    const playerId = latest?.playerId
    if (latest === undefined || playerId === undefined || isBuild(latest)) return undefined
    const end = actions.findLastIndex((action) => action.id === latest.id)
    let first: number | undefined
    let undoneCount = 0
    for (let position = end; position >= 0; position--) {
        const action = actions[position]
        if (action.source !== ActionSource.User) continue
        if (action.playerId !== playerId) break
        first = position
        undoneCount++
        if (isBuild(action)) break
    }
    if (first === undefined || first < reach || undoneCount < 2) return undefined
    const target = actions[first]
    if (!isBuild(target)) return undefined
    if (playerUndoRestriction(actions.slice(first), target, playerId)) return undefined
    return { target, undoneCount }
}
