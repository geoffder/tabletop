import type { GameScoring } from '@tabletop/common'
import type { KingIsDeadProjectedState } from '../model/gameState.js'

// Won or lost: a crown has no points.
export class KingIsDeadScoring implements GameScoring<KingIsDeadProjectedState> {
    finalScores({ players, winningPlayerIds }: KingIsDeadProjectedState): Record<string, number> {
        return Object.fromEntries(
            players.map(({ playerId }) => [playerId, winningPlayerIds.includes(playerId) ? 1 : 0])
        )
    }
}
