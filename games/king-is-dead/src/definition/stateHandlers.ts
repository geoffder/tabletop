import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { PowerStruggleStateHandler } from '../stateHandlers/powerStruggle.js'
import { SummoningStateHandler } from '../stateHandlers/summoning.js'
import { TakingTurnStateHandler } from '../stateHandlers/takingTurn.js'
import { MachineState } from './states.js'

export const KingIsDeadStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedKingIsDeadGameState>
> = {
    [MachineState.TakingTurn]: new TakingTurnStateHandler(),
    [MachineState.Summoning]: new SummoningStateHandler(),
    [MachineState.PowerStruggle]: new PowerStruggleStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
