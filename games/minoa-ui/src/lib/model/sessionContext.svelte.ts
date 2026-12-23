import { createGameSessionContext } from '@tabletop/frontend-components'
import { MinoaGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<MinoaGameSession>()

export function setGameSession(session: MinoaGameSession) {
    setContext(session)
}

export function getGameSession(): MinoaGameSession {
    return getContext()
}
