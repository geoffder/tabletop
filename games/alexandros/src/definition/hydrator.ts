import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { type AlexandrosProjectedState, HydratedAlexandrosGameState } from '../model/gameState.js'
import { HydratedMarch, isMarch } from '../actions/march.js'
import { HydratedDrawCard, isDrawCard } from '../actions/drawCard.js'
import { HydratedTakeCard, isTakeCard } from '../actions/takeCard.js'
import { HydratedOccupy, isOccupy } from '../actions/occupy.js'
import { HydratedLevyTaxes, isLevyTaxes } from '../actions/levyTaxes.js'
import { HydratedRecallGuard, isRecallGuard } from '../actions/recallGuard.js'
import { HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import { HydratedFillMarket, isFillMarket } from '../actions/fillMarket.js'

export class AlexandrosHydrator implements GameHydrator<
    AlexandrosProjectedState,
    HydratedAlexandrosGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        if (isMarch(data)) return new HydratedMarch(data)
        if (isDrawCard(data)) return new HydratedDrawCard(data)
        if (isTakeCard(data)) return new HydratedTakeCard(data)
        if (isOccupy(data)) return new HydratedOccupy(data)
        if (isLevyTaxes(data)) return new HydratedLevyTaxes(data)
        if (isRecallGuard(data)) return new HydratedRecallGuard(data)
        if (isEndTurn(data)) return new HydratedEndTurn(data)
        if (isFillMarket(data)) return new HydratedFillMarket(data)
        throw Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: AlexandrosProjectedState): HydratedAlexandrosGameState {
        return new HydratedAlexandrosGameState(state)
    }
}
