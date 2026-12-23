import type { GameScoring } from '@tabletop/common'
import { HydratedFendoGameState, type FendoGameState } from '../model/gameState.js'

// Each player scores the squares of the closed areas holding their pawns.
export class FendoScoring implements GameScoring<FendoGameState> {
    finalScores(state: FendoGameState): Record<string, number> {
        const hydrated = new HydratedFendoGameState(state)
        const territory = hydrated.territory()
        return Object.fromEntries(
            hydrated.players.map((player) => [player.playerId, territory[player.color]])
        )
    }
}
