import type { GameScoring } from '@tabletop/common'
import { HydratedMinoaGameState, type MinoaGameState } from '../model/gameState.js'

// Each player scores their side's triangles: their own, or with their partner's in the
// four-player game.
export class MinoaScoring implements GameScoring<MinoaGameState> {
    finalScores(state: MinoaGameState): Record<string, number> {
        const hydrated = new HydratedMinoaGameState(state)
        return Object.fromEntries(
            hydrated.players.map((player) => [
                player.playerId,
                hydrated.sideScoreOf(player.playerId)
            ])
        )
    }
}
