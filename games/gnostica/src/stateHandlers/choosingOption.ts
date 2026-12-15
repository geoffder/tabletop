import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedActivateCard, isActivateCard } from '../actions/activateCard.js'
import { HydratedDrawCards, isDrawCards } from '../actions/drawCards.js'
import { HydratedOrient, isOrient } from '../actions/orient.js'
import { HydratedPlacePyramid, isPlacePyramid } from '../actions/placePyramid.js'
import { HydratedPlayCard, isPlayCard } from '../actions/playCard.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { pieceFaction } from '../model/pyramids.js'
import { afterPowers, turnHolder } from './flow.js'

type OptionAction =
    | HydratedPlacePyramid
    | HydratedActivateCard
    | HydratedPlayCard
    | HydratedDrawCards
    | HydratedOrient

// The turn's one option. Without pyramids on the board, the only one is to place a small one.
export class ChoosingOptionStateHandler implements MachineStateHandler<
    OptionAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): action is OptionAction {
        const factionId = context.gameState.currentTurn().factionId
        if (!context.gameState.hasPyramids(factionId)) return isPlacePyramid(action)
        return (
            isActivateCard(action) || isPlayCard(action) || isDrawCards(action) || isOrient(action)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        if (turnHolder(state) !== playerId) return []
        const faction = state.turnFaction()
        if (!state.hasPyramids(faction.id)) return [ActionType.PlacePyramid]
        const onTerritory = state.board.pyramids.some(
            (pyramid) =>
                pieceFaction(pyramid.id) === faction.id &&
                state.board.territoryAt(pyramid) !== undefined
        )
        return [
            ...(onTerritory ? [ActionType.ActivateCard] : []),
            ...(faction.handCount > 0 ? [ActionType.PlayCard] : []),
            ActionType.DrawCards,
            ActionType.Orient
        ]
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        context.gameState.activePlayerIds = [turnHolder(context.gameState)]
    }

    onAction(
        action: OptionAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        const { gameState: state } = context
        if (isActivateCard(action) || isPlayCard(action)) return afterPowers(state)
        state.currentTurn().optionTaken = true
        return MachineState.FinishingTurn
    }
}
