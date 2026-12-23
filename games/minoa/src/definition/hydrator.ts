import { GameAction, type GameHydrator, type HydratedAction } from '@tabletop/common'
import { HydratedMinoaGameState, MinoaGameState } from '../model/gameState.js'
import { HydratedPlaceStick, isPlaceStick } from '../actions/placeStick.js'

export class MinoaHydrator implements GameHydrator<MinoaGameState, HydratedMinoaGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        if (isPlaceStick(data)) return new HydratedPlaceStick(data)
        throw new Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: MinoaGameState): HydratedMinoaGameState {
        return new HydratedMinoaGameState(state)
    }
}
