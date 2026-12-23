import { createContext } from 'svelte'
import type { GameState, HydratedGameState } from '@tabletop/common'
import type { CardTableSession, TableState } from './tableSession.svelte.js'

// What the shared table's components read of a title's session. A session is tied to its own
// state's type, so the components see only the members they use, which every title's session
// has whatever its state.
type TableMembers =
    | 'actingFaction'
    | 'actions'
    | 'addGameStateChangeListener'
    | 'arrangedHand'
    | 'arrangeHand'
    | 'boardOf'
    | 'canTakeBackPlay'
    | 'canTakePool'
    | 'cardFlights'
    | 'cardLetter'
    | 'cardsInPlay'
    | 'cardSpaces'
    | 'chooseFacing'
    | 'coinSize'
    | 'colourWash'
    | 'cornerIndices'
    | 'darkFaces'
    | 'deckAction'
    | 'drawRoom'
    | 'faces'
    | 'facingChoices'
    | 'facingFor'
    | 'facingOptional'
    | 'factionLabel'
    | 'flatBoard'
    | 'flatCoins'
    | 'followViewSettings'
    | 'gameState'
    | 'handHomes'
    | 'handMotion'
    | 'handOfTurn'
    | 'hasLocalSelection'
    | 'inPlayOf'
    | 'isMyTurn'
    | 'isViewingHistory'
    | 'lastTurns'
    | 'layout'
    | 'layouts'
    | 'letGo'
    | 'lookingAtOtherHand'
    | 'markedMinion'
    | 'markedSpaces'
    | 'myFactions'
    | 'offeredDiscards'
    | 'offeredHand'
    | 'pickedCard'
    | 'pickMinimalFaces'
    | 'picks'
    | 'pieceColorOf'
    | 'pieceFactionOf'
    | 'pieceSizeOf'
    | 'pieceTargets'
    | 'pipNames'
    | 'placedOn'
    | 'placedPieces'
    | 'plainFaces'
    | 'playableCards'
    | 'poolOf'
    | 'powerShowOf'
    | 'publishing'
    | 'putDownPlay'
    | 'recallLimit'
    | 'recentTurnMarks'
    | 'removeGameStateChangeListener'
    | 'selectedPiece'
    | 'selectedSpace'
    | 'setCoinSize'
    | 'showHand'
    | 'shownDiscardOf'
    | 'shownHandFaction'
    | 'spacesInPlayOf'
    | 'spaceTargets'
    | 'squareCards'
    | 'swapping'
    | 'swatchOf'
    | 'tapDeck'
    | 'tapDiscard'
    | 'tapHandCard'
    | 'tapPiece'
    | 'tapPoolCard'
    | 'tapSpace'
    | 'toggleColourWash'
    | 'toggleCornerIndices'
    | 'toggleFlatBoard'
    | 'toggleFlatCoins'
    | 'toggleMinimalFaces'
    | 'togglePipNames'
    | 'toggleRecentTurnMarks'
    | 'toggleSquareCards'
    | 'toggleTurnedBoard'
    | 'turnedBoard'
    | 'twoLegStopOf'
    | 'undo'
    | 'undoableAction'
    | 'updatingVisibleState'
    | 'view'
    | 'wonSpaces'

export type CardTable = Pick<
    CardTableSession<GameState, HydratedGameState & TableState>,
    TableMembers
> & {
    // Of the history, only what the history list calls: the whole of it is tied to the state's
    // type through the runtime it holds.
    history: { replayRange(startIndex: number, endIndex?: number): Promise<void> }
}

const [getContext, setContext] = createContext<CardTable>()

export function setTableSession(session: CardTable) {
    setContext(session)
}

export function getTableSession(): CardTable {
    return getContext()
}
