import type { GameScoring } from '@tabletop/common'
import type { GnosticaGameState } from '../model/gameState.js'

// Won or lost: the winning side's players score 1.
export class GnosticaScoring implements GameScoring<GnosticaGameState> {
    finalScores(state: GnosticaGameState): Record<string, number> {
        return Object.fromEntries(
            state.players.map((player) => [
                player.playerId,
                state.winningPlayerIds.includes(player.playerId) ? 1 : 0
            ])
        )
    }
}
