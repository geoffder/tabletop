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
    | 'cornerIndices'
    | 'deckAction'
    | 'drawRoom'
    | 'facingChoices'
    | 'facingFor'
    | 'facingOptional'
    | 'factionLabel'
    | 'gameState'
    | 'handHomes'
    | 'handMotion'
    | 'handOfTurn'
    | 'inPlayOf'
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
    | 'removeGameStateChangeListener'
    | 'selectedPiece'
    | 'selectedSpace'
    | 'showHand'
    | 'shownDiscardOf'
    | 'shownHandFaction'
    | 'spacesInPlayOf'
    | 'spaceTargets'
    | 'swapping'
    | 'swatchOf'
    | 'tapDeck'
    | 'tapDiscard'
    | 'tapHandCard'
    | 'tapPiece'
    | 'tapPoolCard'
    | 'tapSpace'
    | 'twoLegStopOf'
    | 'updatingVisibleState'
    | 'view'

export type CardTable = Pick<
    CardTableSession<GameState, HydratedGameState & TableState>,
    TableMembers
>

const [getContext, setContext] = createContext<CardTable>()

export function setTableSession(session: CardTable) {
    setContext(session)
}

export function getTableSession(): CardTable {
    return getContext()
}
