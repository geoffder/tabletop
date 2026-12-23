import { createContext } from 'svelte'
import type { GameState, HydratedGameState } from '@tabletop/common'
import type { CardTableSession, TableState } from './tableSession.svelte.js'

// What the shared table's components read of a title's session. A session is tied to its own
// state's type, so the components see only the members they use, which every title's session
// has whatever its state.
type TableMembers =
    | 'actingFaction'
    | 'actions'
    | 'arrangedHand'
    | 'arrangeHand'
    | 'canTakeBackPlay'
    | 'canTakePool'
    | 'cardFlights'
    | 'cardLetter'
    | 'cardsInPlay'
    | 'cornerIndices'
    | 'deckAction'
    | 'drawRoom'
    | 'factionLabel'
    | 'gameState'
    | 'handHomes'
    | 'handMotion'
    | 'handOfTurn'
    | 'inPlayOf'
    | 'isViewingHistory'
    | 'layout'
    | 'letGo'
    | 'lookingAtOtherHand'
    | 'myFactions'
    | 'offeredDiscards'
    | 'offeredHand'
    | 'pickedCard'
    | 'picks'
    | 'pipNames'
    | 'plainFaces'
    | 'playableCards'
    | 'poolOf'
    | 'publishing'
    | 'putDownPlay'
    | 'recallLimit'
    | 'showHand'
    | 'shownDiscardOf'
    | 'shownHandFaction'
    | 'swatchOf'
    | 'tapDeck'
    | 'tapDiscard'
    | 'tapHandCard'
    | 'tapPoolCard'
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
