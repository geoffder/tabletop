import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { type HydratedSummonFollower, isSummonFollower } from '../actions/summonFollower.js'
import { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { endTurn, setActive, turnHolder } from './turnFlow.js'

type Context = MachineContext<HydratedKingIsDeadGameState>

export class SummoningStateHandler implements MachineStateHandler<
    HydratedSummonFollower,
    HydratedKingIsDeadGameState
> {
    isValidAction(action: HydratedAction, _context: Context): action is HydratedSummonFollower {
        return isSummonFollower(action)
    }

    validActionsForPlayer(playerId: string, { gameState }: Context): ActionType[] {
        return turnHolder(gameState) === playerId ? [ActionType.SummonFollower] : []
    }

    enter({ gameState }: Context) {
        setActive(gameState)
    }

    onAction(_action: HydratedSummonFollower, { gameState }: Context): MachineState {
        return endTurn(gameState)
    }
}
