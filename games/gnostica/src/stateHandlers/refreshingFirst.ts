import { carriesPlay } from '@tabletop/card-territory'
import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedSkipPower, isSkipPower } from '../actions/skipPower.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { afterRefresh, turnHolder } from './flow.js'

type RefreshAction = HydratedDrawCards | HydratedSkipPower

// After a repeated position, the colour to move may discard and draw before its turn.
export class RefreshingFirstStateHandler implements MachineStateHandler<
    RefreshAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): action is RefreshAction {
        // A card is played only as the turn's option
        return !carriesPlay(action) && (isDrawCards(action) || isSkipPower(action))
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        if (turnHolder(context.gameState) !== playerId) return []
        return [ActionType.DrawCards, ActionType.SkipPower]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        _action: RefreshAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        return afterRefresh(context.gameState)
    }
}
