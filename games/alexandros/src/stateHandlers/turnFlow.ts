import { assertExists, type MachineContext } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { FillMarket } from '../actions/fillMarket.js'
import { ACTIONS_PER_TURN, type HydratedAlexandrosGameState } from '../model/gameState.js'

type Context = MachineContext<HydratedAlexandrosGameState>

export function turnHolder(state: HydratedAlexandrosGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'A player acts only during a turn')
    return turn.playerId
}

// The turn's two actions are done. New cards are turned up first where some were taken, unless the
// game is over.
export function closeTurn(context: Context): MachineState {
    const state = context.gameState
    if (!state.usedRedWalls() && state.hasMarketGap()) {
        state.actionsLeft = 0
        context.addSystemAction(FillMarket, { revealsInfo: true })
        return MachineState.Acting
    }
    return passTurn(state)
}

export function passTurn(state: HydratedAlexandrosGameState): MachineState {
    if (state.usedRedWalls()) return endGame(state)
    state.turnManager.endTurn(state.actionCount)
    const next = state.turnManager.startNextTurn(state.actionCount)
    state.actionsLeft = ACTIONS_PER_TURN
    state.hasLevied = false
    return state.canMarch(next) ? MachineState.Marching : endGame(state)
}

export function endGame(state: HydratedAlexandrosGameState): MachineState {
    state.turnManager.endTurn(state.actionCount)
    state.finish()
    return MachineState.EndOfGame
}
