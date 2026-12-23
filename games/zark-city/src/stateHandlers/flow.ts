import { MachineState } from '../definition/states.js'
import type { HydratedZarkCityGameState } from '../model/gameState.js'

export function turnHolder(state: HydratedZarkCityGameState): string {
    return state.turnFaction().playerId
}

export function beginTurn(state: HydratedZarkCityGameState, factionId: number): MachineState {
    const playerId = state.faction(factionId).playerId
    state.turn = { factionId, drawn: false }
    state.turnManager.startTurn(playerId, state.actionCount)
    state.activePlayerIds = [playerId]
    return MachineState.Drawing
}

// After the turn's option: down to six cards, then a power block wins, the mover's first.
export function afterOption(state: HydratedZarkCityGameState): MachineState {
    const factionId = state.currentTurn().factionId
    if (state.excess(factionId) > 0) return MachineState.Discarding
    state.turnManager.endTurn(state.actionCount)
    const win = state.findWin(factionId)
    if (win) {
        state.finish(win)
        return MachineState.EndOfGame
    }
    return beginTurn(state, state.nextFaction(factionId))
}
