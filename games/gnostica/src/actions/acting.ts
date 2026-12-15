import type { HydratedGnosticaGameState } from '../model/gameState.js'

// The colour taking the turn, when the player controls it.
export function isTurnFaction(
    state: HydratedGnosticaGameState,
    playerId: string,
    factionId: number
): boolean {
    const turn = state.turn
    if (turn === undefined || turn.factionId !== factionId) return false
    return state.faction(factionId).playerId === playerId
}
