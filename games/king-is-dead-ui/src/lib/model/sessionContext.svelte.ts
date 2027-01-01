import { createGameSessionContext } from '@tabletop/frontend-components'
import { KingIsDeadGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<KingIsDeadGameSession>()

export function setGameSession(session: KingIsDeadGameSession) {
    setContext(session)
}

export function getGameSession(): KingIsDeadGameSession {
    return getContext()
}
