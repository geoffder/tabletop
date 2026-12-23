import { assertExists, type GameAction } from '@tabletop/common'
import { isBuildFence, isMovePawn, isPlacePawn, type Edge, type Square } from '@tabletop/fendo'

export type LastTurn = { from?: Square; to?: Square; fence?: Edge }

// What the latest turn on screen touched: where its pawn left and stopped, or where a new pawn
// came in, and the fence it built, read from the actions that led to the state shown.
export function lastTurn(actions: readonly GameAction[]): LastTurn {
    const turn: LastTurn = {}
    for (let index = actions.length - 1; index >= 0; index--) {
        const action = actions[index]
        if (isBuildFence(action)) {
            if (turn.fence !== undefined || turn.to !== undefined) break
            turn.fence = action.edge
        } else if (isMovePawn(action)) {
            assertExists(action.metadata, 'A processed move records where the pawn left')
            turn.to = action.to
            turn.from = action.metadata.from
            break
        } else if (isPlacePawn(action)) {
            if (turn.fence === undefined) turn.to = action.to
            break
        }
    }
    return turn
}
