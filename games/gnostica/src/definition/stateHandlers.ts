import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import { MachineState } from './states.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { BiddingStateHandler } from '../stateHandlers/bidding.js'
import { TakingBidCardsStateHandler } from '../stateHandlers/takingBidCards.js'
import { RefreshingFirstStateHandler } from '../stateHandlers/refreshingFirst.js'
import { MovingZodiacStateHandler } from '../stateHandlers/movingZodiac.js'
import { ChoosingOptionStateHandler } from '../stateHandlers/choosingOption.js'
import { UsingPowersStateHandler } from '../stateHandlers/usingPowers.js'
import { FinishingTurnStateHandler } from '../stateHandlers/finishingTurn.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'

export const GnosticaStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedGnosticaGameState>
> = {
    [MachineState.Bidding]: new BiddingStateHandler(),
    [MachineState.TakingBidCards]: new TakingBidCardsStateHandler(),
    [MachineState.RefreshingFirst]: new RefreshingFirstStateHandler(),
    [MachineState.MovingZodiac]: new MovingZodiacStateHandler(),
    [MachineState.ChoosingOption]: new ChoosingOptionStateHandler(),
    [MachineState.UsingPowers]: new UsingPowersStateHandler(),
    [MachineState.FinishingTurn]: new FinishingTurnStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
