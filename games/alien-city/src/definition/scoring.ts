import type { GameScoring } from '@tabletop/common'
import { HydratedAlienCityGameState, type AlienCityGameState } from '../model/gameState.js'

export class AlienCityScoring implements GameScoring<AlienCityGameState> {
    finalScores(state: AlienCityGameState): Record<string, number> {
        const hydrated = new HydratedAlienCityGameState(state)
        return Object.fromEntries(
            hydrated.players.map((player) => [
                player.playerId,
                hydrated.scoreOf(player.playerId).total
            ])
        )
    }
}
