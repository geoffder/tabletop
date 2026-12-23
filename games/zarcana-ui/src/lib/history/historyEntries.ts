import type { GameAction } from '@tabletop/common'
import {
    isActivateTerritory,
    isCallEnd,
    isDiscardForWild,
    isDrawCards,
    isPass,
    isPlayCard,
    isReorient,
    isSkipPower,
    isTurnOverCard,
    isUsePower,
    UseKind
} from '@tabletop/zarcana'
import { actionFaction, type HistoryRules } from '@tabletop/card-territory-ui'

// A turn did something on the board to replay when it turned pyramids or used a power there.
// Trading hands, drawing, taking back discards and copying a major change nothing on it.
const OFF_BOARD: ReadonlySet<UseKind> = new Set([
    UseKind.Trade,
    UseKind.Draw,
    UseKind.Recall,
    UseKind.Copy
])

// Zarcana's turns: the actions a colour takes on its turn. There is no End turn: a turn ends
// where the next colour acts. Bids, the first pyramids, tribute handed to the Emperor and the
// final scores stand alone.
export function zarcanaHistory(toPlay: number | undefined): HistoryRules {
    return {
        isTurnAction: (action: GameAction) =>
            isPlayCard(action) ||
            isActivateTerritory(action) ||
            isDiscardForWild(action) ||
            isReorient(action) ||
            isDrawCards(action) ||
            isPass(action) ||
            isCallEnd(action) ||
            isUsePower(action) ||
            isSkipPower(action) ||
            isTurnOverCard(action),
        factionOf: actionFaction,
        ...(toPlay === undefined ? {} : { toPlay }),
        changesBoard: (action) =>
            isReorient(action) || (isUsePower(action) && !OFF_BOARD.has(action.use.kind))
    }
}
