import type { GameAction } from '@tabletop/common'
import {
    isActivateCard,
    isDrawCards,
    isEndTurn,
    isMoveZodiac,
    isOrient,
    isPlayCard,
    isSkipPower,
    isTurnOverCard,
    isUsePower,
    UseKind
} from '@tabletop/gnostica'

// A colour's turn: every action from its first to its End turn, which grows as it is played.
export type TurnEntry = {
    kind: 'turn'
    id: string
    factionId: number
    // Positions in the action list, for replaying the turn.
    firstIndex: number
    lastIndex: number
    actions: GameAction[]
    ended: boolean
}

// Something outside any turn: the bids for turn order, a pyramid placed at the start.
export type NoteEntry = { kind: 'note'; id: string; index: number; action: GameAction }

// The start of a round: each colour takes one turn a round.
export type RoundEntry = { kind: 'round'; id: string; round: number }

export type HistoryEntry = TurnEntry | NoteEntry | RoundEntry

function factionOf(action: GameAction): number | undefined {
    const factionId = (action as { factionId?: unknown }).factionId
    return typeof factionId === 'number' ? factionId : undefined
}

// The actions a turn is made of; the rest stand alone.
function isTurnAction(action: GameAction): boolean {
    return (
        isMoveZodiac(action) ||
        isActivateCard(action) ||
        isPlayCard(action) ||
        isDrawCards(action) ||
        isOrient(action) ||
        isUsePower(action) ||
        isSkipPower(action) ||
        isTurnOverCard(action) ||
        isEndTurn(action)
    )
}

// The history in order, oldest first: turns, each round opened by a divider, and the notes
// between. A round starts with the first turn and again whenever a colour that has already
// taken a turn this round starts another.
export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    let open: TurnEntry | undefined
    let round = 0
    let playedThisRound = new Set<number>()
    actions.forEach((action, index) => {
        const factionId = factionOf(action)
        if (factionId === undefined || !isTurnAction(action)) {
            entries.push({ kind: 'note', id: action.id, index, action })
            return
        }
        if (open && open.factionId !== factionId) open = undefined
        if (!open) {
            if (round === 0 || playedThisRound.has(factionId)) {
                round += 1
                playedThisRound = new Set()
                entries.push({ kind: 'round', id: `round-${round}`, round })
            }
            playedThisRound.add(factionId)
            open = {
                kind: 'turn',
                id: action.id,
                factionId,
                firstIndex: index,
                lastIndex: index,
                actions: [],
                ended: false
            }
            entries.push(open)
        }
        open.actions.push(action)
        open.lastIndex = index
        if (isEndTurn(action)) {
            open.ended = true
            open = undefined
        }
    })
    return entries
}

// Whether a turn did something on the board to replay: turned a pyramid, or used a power on
// it. Playing or activating a card, drawing, trading hands, taking from the discards and
// copying another card change nothing there.
const OFF_BOARD: ReadonlySet<UseKind> = new Set([UseKind.Trade, UseKind.Recall, UseKind.Copy])

export function changesBoard(entry: TurnEntry): boolean {
    return entry.actions.some(
        (action) => isOrient(action) || (isUsePower(action) && !OFF_BOARD.has(action.use.kind))
    )
}

// The history as the panel lists it, newest first: each round under its heading, its own
// entries newest first, and what came before the first turn (the bids for turn order, the
// first pyramids) under its own.
export type HistorySection = { id: string; title: string; entries: (TurnEntry | NoteEntry)[] }

export function historySections(entries: readonly HistoryEntry[]): HistorySection[] {
    const sections: HistorySection[] = []
    let current: HistorySection | undefined
    for (const entry of entries) {
        if (entry.kind === 'round') {
            current = { id: entry.id, title: `Round ${entry.round}`, entries: [] }
            sections.push(current)
            continue
        }
        if (!current) {
            current = { id: 'setup', title: 'Setting up', entries: [] }
            sections.push(current)
        }
        current.entries.push(entry)
    }
    return sections
        .map((section) => ({ ...section, entries: section.entries.toReversed() }))
        .toReversed()
}
