import { createGameSessionContext } from '@tabletop/frontend-components'
import { AlienCityGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<AlienCityGameSession>()

export function setGameSession(session: AlienCityGameSession) {
    setContext(session)
}

export function getGameSession(): AlienCityGameSession {
    return getContext()
}
