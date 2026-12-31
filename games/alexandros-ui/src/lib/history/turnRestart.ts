import { ActionSource, type GameAction, playerUndoRestriction } from '@tabletop/common'
import { isMarch } from '@tabletop/alexandros'

export type TurnRestart = { target: GameAction; undoneCount: number }

// Restart turn takes back everything the player has done this turn that Undo still reaches, when
// that is more than Undo alone would: from the march, or from the action after it if the march
// turned up a card. `reach` is the place in `actions` from which Undo may take back at all.
export function turnRestart(
    actions: readonly GameAction[],
    reach: number,
    latest: GameAction | undefined
): TurnRestart | undefined {
    const playerId = latest?.playerId
    if (latest === undefined || playerId === undefined) return undefined
    const end = actions.findLastIndex((action) => action.id === latest.id)
    let first: number | undefined
    let undoneCount = 0
    for (let position = end; position >= reach; position--) {
        const action = actions[position]
        if (action === undefined || action.source !== ActionSource.User) continue
        if (action.playerId !== playerId) break
        if (playerUndoRestriction(actions.slice(position), action, playerId)) break
        first = position
        undoneCount++
        if (isMarch(action)) break
    }
    if (first === undefined || undoneCount < 2) return undefined
    const target = actions[first]
    return target && { target, undoneCount }
}
