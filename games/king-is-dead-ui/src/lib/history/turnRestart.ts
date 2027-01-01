import { ActionSource, type GameAction, playerUndoRestriction } from '@tabletop/common'
import { isPlayCard } from '@tabletop/king-is-dead'

export type TurnRestart = { target: GameAction; undoneCount: number }

// Restart turn takes back the card played and the summons after it, where Undo still reaches both:
// more than Undo alone would. `reach` is the place in `actions` from which Undo may take back at
// all.
export function turnRestart(
    actions: readonly GameAction[],
    reach: number,
    latest: GameAction | undefined
): TurnRestart | undefined {
    const playerId = latest?.playerId
    if (latest === undefined || playerId === undefined || isPlayCard(latest)) return undefined
    const end = actions.findLastIndex((action) => action.id === latest.id)
    const own = (position: number) => actions[position]?.source === ActionSource.User
    let start = end - 1
    while (start >= reach && !own(start)) start--
    const target = actions[start]
    if (start < reach || target === undefined) return undefined
    if (!isPlayCard(target) || target.playerId !== playerId) return undefined
    if (playerUndoRestriction(actions.slice(start), target, playerId)) return undefined
    return { target, undoneCount: 2 }
}
