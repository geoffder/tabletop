import { GameAction, type GameHydrator, type HydratedAction } from '@tabletop/common'
import { HydratedFendoGameState, FendoGameState } from '../model/gameState.js'
import { HydratedMovePawn, isMovePawn } from '../actions/movePawn.js'
import { HydratedBuildFence, isBuildFence } from '../actions/buildFence.js'
import { HydratedPlacePawn, isPlacePawn } from '../actions/placePawn.js'

export class FendoHydrator implements GameHydrator<FendoGameState, HydratedFendoGameState> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isMovePawn(data):
                return new HydratedMovePawn(data)
            case isBuildFence(data):
                return new HydratedBuildFence(data)
            case isPlacePawn(data):
                return new HydratedPlacePawn(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: FendoGameState): HydratedFendoGameState {
        return new HydratedFendoGameState(state)
    }
}
