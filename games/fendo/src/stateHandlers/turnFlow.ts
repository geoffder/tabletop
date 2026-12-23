import { assert, assertExists } from '@tabletop/common'
import { HydratedFendoGameState } from '../model/gameState.js'
import { MachineState } from '../definition/states.js'
import { EndReason, type GameEnding } from '../model/ending.js'

export function turnHolder(state: HydratedFendoGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'A pawn moves, builds or comes into play only during a turn')
    return turn.playerId
}

export type TurnOutcome = { next: MachineState; passedPlayerId?: string; ending?: GameEnding }

// After a fence or a placement: the game ends once the open area is gone, or on the larger boards
// once a colour holds most of the board. Otherwise the opponent moves, or passes with no action.
// Some pawn in an open area can always build without moving (see docs/rules-interpretations.md),
// so the mover can act whenever the opponent cannot.
export function finishTurn(state: HydratedFendoGameState, moverId: string): TurnOutcome {
    state.turnManager.endTurn(state.actionCount)
    if (state.board.openArea() === undefined) {
        return { next: MachineState.EndOfGame, ending: state.declareEnding(EndReason.Enclosed) }
    }
    if (state.majorityColor() !== undefined) {
        return { next: MachineState.EndOfGame, ending: state.declareEnding(EndReason.Majority) }
    }
    const opponentId = state.opponentOf(moverId)
    if (state.canAct(opponentId)) {
        state.turnManager.startTurn(opponentId, state.actionCount)
        return { next: MachineState.TakingTurn }
    }
    assert(state.canAct(moverId), 'One player can always act while an open area remains')
    state.turnManager.startTurn(moverId, state.actionCount)
    return { next: MachineState.TakingTurn, passedPlayerId: opponentId }
}
