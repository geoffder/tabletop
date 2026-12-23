import { isCallGameAction, type CallGameAction, type GameAction } from '@tabletop/common'
import { isPlaceStick, type Gain, type StickColor } from '@tabletop/minoa'

// A stick placed, with the edge it filled with the last coloured sticks, and the triangles it
// gained any colour.
export type PlaceEntry = {
    kind: 'place'
    id: string
    firstIndex: number
    lastIndex: number
    playerId: string
    stickId: number
    color: StickColor
    line: number
    filled?: { playerId: string; stickIds: number[] }
    gains: Gain[]
}

// A call, a concession or a stall ends the game with a system action of its own.
export type CallEntry = {
    kind: 'call'
    id: string
    firstIndex: number
    lastIndex: number
    action: CallGameAction
}

export type HistoryEntry = PlaceEntry | CallEntry

export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    return actions.flatMap((action, index): HistoryEntry[] => {
        const span = { id: action.id, firstIndex: index, lastIndex: index }
        if (isCallGameAction(action)) return [{ kind: 'call', ...span, action }]
        if (!isPlaceStick(action)) return []
        const metadata = action.metadata
        if (metadata === undefined) throw Error('A placed stick records what it did')
        const { filledPlayerId, filledStickIds } = metadata
        return [
            {
                kind: 'place',
                ...span,
                playerId: action.playerId,
                stickId: metadata.stickId,
                color: metadata.color,
                line: action.line,
                filled:
                    filledPlayerId === undefined || filledStickIds === undefined
                        ? undefined
                        : { playerId: filledPlayerId, stickIds: filledStickIds },
                gains: metadata.gains
            }
        ]
    })
}
