import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import { type HydratedDrawCard, isDrawCard } from '../actions/drawCard.js'
import { type HydratedEndTurn, isEndTurn } from '../actions/endTurn.js'
import { type HydratedFillMarket, isFillMarket } from '../actions/fillMarket.js'
import { type HydratedLevyTaxes, isLevyTaxes } from '../actions/levyTaxes.js'
import { type HydratedOccupy, isOccupy } from '../actions/occupy.js'
import { type HydratedRecallGuard, isRecallGuard } from '../actions/recallGuard.js'
import { type HydratedTakeCard, isTakeCard } from '../actions/takeCard.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { type HydratedAlexandrosGameState, WINNING_SCORE } from '../model/gameState.js'
import { closeTurn, endGame, passTurn, turnHolder } from './turnFlow.js'

type Context = MachineContext<HydratedAlexandrosGameState>

type ActingAction =
    | HydratedDrawCard
    | HydratedTakeCard
    | HydratedOccupy
    | HydratedLevyTaxes
    | HydratedRecallGuard
    | HydratedEndTurn
    | HydratedFillMarket

export class ActingStateHandler implements MachineStateHandler<
    ActingAction,
    HydratedAlexandrosGameState
> {
    isValidAction(action: HydratedAction, { gameState }: Context): action is ActingAction {
        if (isFillMarket(action)) return gameState.actionsLeft === 0
        return (
            gameState.actionsLeft > 0 &&
            (isDrawCard(action) ||
                isTakeCard(action) ||
                isOccupy(action) ||
                isLevyTaxes(action) ||
                isRecallGuard(action) ||
                isEndTurn(action))
        )
    }

    validActionsForPlayer(playerId: string, { gameState }: Context): ActionType[] {
        if (turnHolder(gameState) !== playerId || gameState.actionsLeft === 0) return []
        const player = gameState.getPlayerState(playerId)
        const valid: ActionType[] = []
        if (gameState.drawableCount() > 0) valid.push(ActionType.DrawCard)
        if (gameState.market.some((cardId) => cardId !== null)) valid.push(ActionType.TakeCard)
        if (player.guardsInSupply().length > 0) valid.push(ActionType.Occupy)
        if (gameState.canLevy(playerId)) valid.push(ActionType.LevyTaxes)
        if (player.guards.length > 0) valid.push(ActionType.RecallGuard)
        valid.push(ActionType.EndTurn)
        return valid
    }

    enter({ gameState }: Context) {
        gameState.activePlayerIds = [turnHolder(gameState)]
    }

    onAction(action: ActingAction, context: Context): MachineState {
        const { gameState } = context
        if (isFillMarket(action)) return passTurn(gameState)
        if (isLevyTaxes(action) && gameState.players.some(({ score }) => score >= WINNING_SCORE)) {
            return endGame(gameState)
        }
        gameState.actionsLeft = isEndTurn(action) ? 0 : gameState.actionsLeft - 1
        return gameState.actionsLeft > 0 ? MachineState.Acting : closeTurn(context)
    }
}
