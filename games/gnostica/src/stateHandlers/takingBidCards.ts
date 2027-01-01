import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedTakeBidCards, isTakeBidCards, TakeBidCards } from '../actions/takeBidCards.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedGnosticaGameState } from '../model/gameState.js'
import { newTurn } from '../model/turn.js'
import { beginTurn, recordStartingPosition, turnHolder } from './flow.js'

// From the colour that will go last, back round to the first, each takes bid cards up to six.
// A colour left no choice takes the cards at once.
export class TakingBidCardsStateHandler implements MachineStateHandler<
    HydratedTakeBidCards,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): action is HydratedTakeBidCards {
        return isTakeBidCards(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        return turnHolder(context.gameState) === playerId ? [ActionType.TakeBidCards] : []
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        const { gameState: state } = context
        const faction = state.turnFaction()
        state.activePlayerIds = [faction.playerId]
        if (faction.room() === state.bidPool.length) {
            context.addSystemAction(TakeBidCards, {
                playerId: faction.playerId,
                factionId: faction.id,
                cardIds: [...state.bidPool]
            })
        }
    }

    onAction(
        _action: HydratedTakeBidCards,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        const { gameState: state } = context
        const seat = state.seats.indexOf(state.currentTurn().factionId)
        const previous = state.seats[seat - 1]
        if (previous !== undefined && state.bidPool.length > 0) {
            state.turn = newTurn(previous)
            return MachineState.TakingBidCards
        }
        const first = state.seats[0]
        if (first === undefined) throw Error('The table has seats')
        recordStartingPosition(state, first, context.gameConfig)
        return beginTurn(state, first)
    }
}
