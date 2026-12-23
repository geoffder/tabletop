import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedActivateTerritory, isActivateTerritory } from '../actions/activateTerritory.js'
import { HydratedCallEnd, isCallEnd } from '../actions/callEnd.js'
import { HydratedDiscardForWild, isDiscardForWild } from '../actions/discardForWild.js'
import { DRAW_OPTION, HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedPass, isPass } from '../actions/pass.js'
import { HydratedPlayCard, isPlayCard } from '../actions/playCard.js'
import { HydratedReorient, isReorient } from '../actions/reorient.js'
import { HydratedStart, isStart } from '../actions/start.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { sameSuit } from '../model/cards.js'
import { HydratedZarcanaGameState } from '../model/gameState.js'
import { afterOption, turnHolder } from './flow.js'

type OptionAction =
    | HydratedStart
    | HydratedPlayCard
    | HydratedActivateTerritory
    | HydratedDiscardForWild
    | HydratedReorient
    | HydratedDrawCards
    | HydratedPass
    | HydratedCallEnd

// The turn's one option of the rulebook's eight.
export class ChoosingOptionStateHandler implements MachineStateHandler<
    OptionAction,
    HydratedZarcanaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedZarcanaGameState>
    ): action is OptionAction {
        return (
            isStart(action) ||
            isPlayCard(action) ||
            isActivateTerritory(action) ||
            isDiscardForWild(action) ||
            isReorient(action) ||
            isDrawCards(action) ||
            isPass(action) ||
            isCallEnd(action)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedZarcanaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (turnHolder(state) !== playerId) return []
        const faction = state.turnFaction()
        const actions: ActionType[] = []
        if (!state.hasPyramids(faction.id)) {
            actions.push(ActionType.Start)
        } else {
            if (faction.handCount > 0) actions.push(ActionType.PlayCard)
            const canActivate = state.board.territories.some((territory) =>
                HydratedActivateTerritory.canActivate(state, faction.id, territory)
            )
            if (canActivate) actions.push(ActionType.ActivateTerritory)
            if (hasDouble(faction.knownHand())) actions.push(ActionType.DiscardForWild)
            actions.push(ActionType.Reorient)
        }
        if (Math.min(DRAW_OPTION, state.handRoom(faction.id), state.drawableCount()) > 0) {
            actions.push(ActionType.DrawCards)
        }
        actions.push(ActionType.Pass)
        if (state.mayCallEnd()) actions.push(ActionType.CallEnd)
        return actions
    }

    enter(context: MachineContext<HydratedZarcanaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        _action: OptionAction,
        context: MachineContext<HydratedZarcanaGameState>
    ): MachineState {
        return afterOption(context.gameState, context)
    }
}

function hasDouble(hand: readonly number[]): boolean {
    return hand.some((cardId, index) =>
        hand.slice(index + 1).some((other) => sameSuit(cardId, other))
    )
}
