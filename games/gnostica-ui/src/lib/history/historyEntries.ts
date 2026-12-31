import type { GameAction } from '@tabletop/common'
import {
    isActivateCard,
    isDrawCards,
    isEndTurn,
    isMoveZodiac,
    isOrient,
    isPlacePyramid,
    isPlayCard,
    isSkipPower,
    isTurnOverCard,
    isUsePower,
    UseKind
} from '@tabletop/gnostica'
import {
    actionFaction,
    changesBoard as changesBoardBy,
    historyEntries as historyEntriesBy,
    type HistoryEntry,
    type HistoryRules,
    type TurnEntry
} from '@tabletop/card-territory-ui'

export {
    type HistoryEntry,
    type HistorySection,
    historySections,
    type NoteEntry,
    type RoundEntry,
    type TurnEntry
} from '@tabletop/card-territory-ui'

// A turn did something on the board to replay when it turned a pyramid or used a power on it.
// Playing or activating a card, drawing, trading hands, taking from the discards and copying
// another card change nothing there.
const OFF_BOARD: ReadonlySet<UseKind> = new Set([UseKind.Trade, UseKind.Recall, UseKind.Copy])

// Gnostica's turns: the actions a turn is made of, up to its End turn; the rest stand alone.
export const GNOSTICA_HISTORY: HistoryRules = {
    isTurnAction: (action) =>
        isMoveZodiac(action) ||
        isActivateCard(action) ||
        isPlayCard(action) ||
        isDrawCards(action) ||
        isOrient(action) ||
        isUsePower(action) ||
        isSkipPower(action) ||
        isTurnOverCard(action) ||
        isEndTurn(action),
    // Every action names the colour it was taken for, as a player may have two.
    factionOf: (action) => actionFaction(action, []),
    endsTurn: isEndTurn,
    changesBoard: (action) =>
        isPlacePyramid(action) ||
        isOrient(action) ||
        (isUsePower(action) && !OFF_BOARD.has(action.use.kind))
}

export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    return historyEntriesBy(actions, GNOSTICA_HISTORY)
}

export function changesBoard(entry: TurnEntry): boolean {
    return changesBoardBy(entry, GNOSTICA_HISTORY)
}
