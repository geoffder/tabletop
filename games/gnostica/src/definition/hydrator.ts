import { GameAction, type GameHydrator, type HydratedAction } from '@tabletop/common'
import { type GnosticaProjectedState, HydratedGnosticaGameState } from '../model/gameState.js'
import { HydratedBid, isBid } from '../actions/bid.js'
import { HydratedRevealBids, isRevealBids } from '../actions/revealBids.js'
import { HydratedTakeBidCards, isTakeBidCards } from '../actions/takeBidCards.js'
import { HydratedMoveZodiac, isMoveZodiac } from '../actions/moveZodiac.js'
import { HydratedPlacePyramid, isPlacePyramid } from '../actions/placePyramid.js'
import { HydratedActivateCard, isActivateCard } from '../actions/activateCard.js'
import { HydratedPlayCard, isPlayCard } from '../actions/playCard.js'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedOrient, isOrient } from '../actions/orient.js'
import { HydratedUsePower, isUsePower } from '../actions/usePower.js'
import { HydratedSkipPower, isSkipPower } from '../actions/skipPower.js'
import { HydratedTurnOverCard, isTurnOverCard } from '../actions/turnOverCard.js'
import { HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import { HydratedRollZodiac, isRollZodiac } from '../actions/rollZodiac.js'

export class GnosticaHydrator implements GameHydrator<
    GnosticaProjectedState,
    HydratedGnosticaGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isBid(data):
                return new HydratedBid(data)
            case isRevealBids(data):
                return new HydratedRevealBids(data)
            case isTakeBidCards(data):
                return new HydratedTakeBidCards(data)
            case isMoveZodiac(data):
                return new HydratedMoveZodiac(data)
            case isPlacePyramid(data):
                return new HydratedPlacePyramid(data)
            case isActivateCard(data):
                return new HydratedActivateCard(data)
            case isPlayCard(data):
                return new HydratedPlayCard(data)
            case isDrawCards(data):
                return new HydratedDrawCards(data)
            case isOrient(data):
                return new HydratedOrient(data)
            case isUsePower(data):
                return new HydratedUsePower(data)
            case isSkipPower(data):
                return new HydratedSkipPower(data)
            case isTurnOverCard(data):
                return new HydratedTurnOverCard(data)
            case isEndTurn(data):
                return new HydratedEndTurn(data)
            case isRollZodiac(data):
                return new HydratedRollZodiac(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: GnosticaProjectedState): HydratedGnosticaGameState {
        return new HydratedGnosticaGameState(state)
    }
}
