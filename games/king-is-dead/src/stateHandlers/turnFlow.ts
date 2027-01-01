import { assertExists, turnOrderFrom } from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'

export function turnHolder(state: HydratedKingIsDeadGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'A player acts only during a turn')
    return turn.playerId
}

export function endTurn(state: HydratedKingIsDeadGameState): MachineState {
    state.turnManager.endTurn(state.actionCount)
    return nextTurn(state)
}

// On to the next player with a card left. Those without can only pass, and do so here; once
// everyone has, the contested region is decided.
export function nextTurn(state: HydratedKingIsDeadGameState): MachineState {
    const { turnManager } = state
    const next = turnManager.nextPlayer(turnManager.lastPlayer())
    for (const playerId of turnOrderFrom(turnManager.turnOrder, next)) {
        if (state.passedPlayerIds.length === state.numPlayers) break
        if (state.hasCards(playerId)) {
            turnManager.startTurn(playerId, state.actionCount)
            return MachineState.TakingTurn
        }
        state.passedPlayerIds.push(playerId)
    }
    return MachineState.PowerStruggle
}

export function endGame(state: HydratedKingIsDeadGameState): MachineState {
    state.finish()
    return MachineState.EndOfGame
}

// The player whose turn it is, or nobody while the rules take their course.
export function setActive(state: HydratedKingIsDeadGameState) {
    state.activePlayerIds = [turnHolder(state)]
}
