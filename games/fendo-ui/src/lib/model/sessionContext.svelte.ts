import { createGameSessionContext } from '@tabletop/frontend-components'
import { FendoGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<FendoGameSession>()

export function setGameSession(session: FendoGameSession) {
    setContext(session)
}

export function getGameSession(): FendoGameSession {
    return getContext()
}
