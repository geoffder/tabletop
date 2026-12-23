import type { HydratedMinoaGameState, SeatColor } from '@tabletop/minoa'
import type { HistoryEntry } from '$lib/history/historyEntries.js'

// What the last move put on the board: the stick placed, in the mover's colour, and the sticks
// that then filled the edge, in the filler's.
export type LastMove = {
    mover: SeatColor
    line: number
    filled?: { color: SeatColor; lines: number[] }
}

export function lastMoveOf(
    entry: HistoryEntry | undefined,
    state: HydratedMinoaGameState
): LastMove | undefined {
    if (entry === undefined || entry.kind === 'call') return undefined
    const filled = entry.filled
    return {
        mover: state.sticksOf(entry.playerId),
        line: entry.line,
        filled:
            filled === undefined
                ? undefined
                : {
                      color: state.sticksOf(filled.playerId),
                      lines: filled.stickIds.map((id) => {
                          const stick = state.board.sticks[id]
                          if (stick?.id !== id) throw Error(`Stick ${id} is on the board`)
                          return stick.line
                      })
                  }
    }
}
