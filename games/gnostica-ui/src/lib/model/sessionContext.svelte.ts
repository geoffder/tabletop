import { createGameSessionContext } from '@tabletop/frontend-components'
import { GnosticaGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<GnosticaGameSession>()

export function setGameSession(session: GnosticaGameSession) {
    setContext(session)
}

export function getGameSession(): GnosticaGameSession {
    return getContext()
}
