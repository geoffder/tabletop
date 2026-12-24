import { GameAction, type GameHydrator, type HydratedAction } from '@tabletop/common'
import { HydratedAlienCityGameState, AlienCityGameState } from '../model/gameState.js'
import { HydratedBuild, isBuild } from '../actions/build.js'
import { HydratedCapTower, isCapTower } from '../actions/capTower.js'
import { HydratedSkipCap, isSkipCap } from '../actions/skipCap.js'

export class AlienCityHydrator implements GameHydrator<
    AlienCityGameState,
    HydratedAlienCityGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isBuild(data):
                return new HydratedBuild(data)
            case isCapTower(data):
                return new HydratedCapTower(data)
            case isSkipCap(data):
                return new HydratedSkipCap(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: AlienCityGameState): HydratedAlienCityGameState {
        return new HydratedAlienCityGameState(state)
    }
}
