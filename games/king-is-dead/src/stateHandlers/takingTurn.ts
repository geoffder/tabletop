import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { type HydratedPass, isPass } from '../actions/pass.js'
import { type HydratedPlayCard, isPlayCard } from '../actions/playCard.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { endTurn, setActive, turnHolder } from './turnFlow.js'

type Context = MachineContext<HydratedKingIsDeadGameState>
type TurnAction = HydratedPlayCard | HydratedPass

export class TakingTurnStateHandler implements MachineStateHandler<
    TurnAction,
    HydratedKingIsDeadGameState
> {
    isValidAction(action: HydratedAction, _context: Context): action is TurnAction {
        return isPlayCard(action) || isPass(action)
    }

    validActionsForPlayer(playerId: string, { gameState }: Context): ActionType[] {
        if (turnHolder(gameState) !== playerId) return []
        return gameState.playableCards(playerId).length > 0
            ? [ActionType.PlayCard, ActionType.Pass]
            : [ActionType.Pass]
    }

    enter({ gameState }: Context) {
        setActive(gameState)
    }

    onAction(action: TurnAction, { gameState }: Context): MachineState {
        if (isPlayCard(action) && gameState.hasFollowersOnMap()) return MachineState.Summoning
        return endTurn(gameState)
    }
}
