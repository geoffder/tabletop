import { createGameSessionContext } from '@tabletop/frontend-components'
import { AlexandrosGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<AlexandrosGameSession>()

export function setGameSession(session: AlexandrosGameSession) {
    setContext(session)
}

export function getGameSession(): AlexandrosGameSession {
    return getContext()
}
