import { createGameSessionContext } from '@tabletop/frontend-components'
import type { GameState, HydratedGameState } from '@tabletop/common'
import type { CardTableSession, TableState } from './tableSession.svelte.js'

// The table's session, as the shared components reach it.
export type AnyCardTableSession = CardTableSession<GameState, HydratedGameState & TableState>

const [getContext, setContext] = createGameSessionContext<AnyCardTableSession>()

export function setTableSession(session: AnyCardTableSession) {
    setContext(session)
}

export function getTableSession(): AnyCardTableSession {
    return getContext()
}
