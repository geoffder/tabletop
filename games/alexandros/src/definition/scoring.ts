import type { GameScoring } from '@tabletop/common'
import type { AlexandrosProjectedState } from '../model/gameState.js'

export class AlexandrosScoring implements GameScoring<AlexandrosProjectedState> {
    finalScores(state: AlexandrosProjectedState): Record<string, number> {
        return Object.fromEntries(state.players.map(({ playerId, score }) => [playerId, score]))
    }
}
