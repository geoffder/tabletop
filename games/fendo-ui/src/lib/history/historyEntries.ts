import { assertExists, isCallGameAction, type GameAction } from '@tabletop/common'
import {
    isBuildFence,
    isMovePawn,
    isPlacePawn,
    pawnColor,
    type ClosedArea,
    type Edge,
    type GameEnding,
    type PawnColor,
    type Square
} from '@tabletop/fendo'

type Span = { id: string; firstIndex: number; lastIndex: number }
type Played = Span & { playerId: string; color: PawnColor; passedPlayerId?: string }

// A move and the fence built after it, or the move alone while its fence is still to come, or a
// fence built without a move (or whose move came before the history shown begins).
export type TurnEntry = Played & {
    kind: 'turn'
    move?: { from: Square; to: Square }
    fence?: Edge
    closed: ClosedArea[]
    ending?: GameEnding
}

export type PlaceEntry = Played & { kind: 'place'; square: Square }

// A game called, conceded or ended as stalled.
export type CallEntry = Span & { kind: 'call'; action: GameAction }

export type HistoryEntry = TurnEntry | PlaceEntry | CallEntry

export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    actions.forEach((action, index) => {
        const span = { id: action.id, firstIndex: index, lastIndex: index }
        if (isMovePawn(action)) {
            assertExists(action.metadata, 'A processed move records where the pawn left')
            entries.push({
                ...span,
                kind: 'turn',
                playerId: action.playerId,
                color: pawnColor(action.pawnId),
                move: { from: action.metadata.from, to: action.to },
                closed: []
            })
        } else if (isBuildFence(action)) {
            assertExists(action.metadata, 'A processed fence records what it closed')
            const { closed, ending, passedPlayerId } = action.metadata
            const previous = entries.at(-1)
            if (
                previous?.kind === 'turn' &&
                previous.fence === undefined &&
                previous.playerId === action.playerId &&
                previous.lastIndex === index - 1
            ) {
                Object.assign(previous, {
                    fence: action.edge,
                    closed,
                    ending,
                    passedPlayerId,
                    lastIndex: index
                })
            } else {
                entries.push({
                    ...span,
                    kind: 'turn',
                    playerId: action.playerId,
                    color: pawnColor(action.pawnId),
                    fence: action.edge,
                    closed,
                    ending,
                    passedPlayerId
                })
            }
        } else if (isPlacePawn(action)) {
            assertExists(action.metadata, 'A processed placement records its pawn')
            entries.push({
                ...span,
                kind: 'place',
                playerId: action.playerId,
                color: pawnColor(action.metadata.pawnId),
                square: action.to,
                passedPlayerId: action.metadata.passedPlayerId
            })
        } else if (isCallGameAction(action)) {
            entries.push({ ...span, kind: 'call', action })
        }
    })
    return entries
}
