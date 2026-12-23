import { assertExists } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { EndReason, HydratedMinoaGameState } from '../model/gameState.js'

export function turnHolder(state: HydratedMinoaGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'Sticks are placed only during a turn')
    return turn.playerId
}

// After a stick, the game ends once every region has an owner; otherwise the next player in turn
// order moves, and the game ends if they have no stick they can place.
export function finishTurn(state: HydratedMinoaGameState, mover: string): MachineState {
    state.turnManager.endTurn(state.actionCount)
    if (state.board.allAssigned()) {
        state.declareResult(EndReason.AllAssigned)
        return MachineState.EndOfGame
    }
    const next = state.turnManager.nextPlayer(mover)
    if (!state.hasMove(next)) {
        state.declareResult(EndReason.NoMove, next)
        return MachineState.EndOfGame
    }
    state.turnManager.startTurn(next, state.actionCount)
    return MachineState.TakingTurn
}
