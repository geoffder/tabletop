import type { GameProgress, GameProgression } from '@tabletop/common'
import { type AlexandrosProjectedState, DARK_WALLS, WINNING_SCORE } from '../model/gameState.js'

// Whichever is nearer: the last dark wall, or a hundred points.
export class AlexandrosProgression implements GameProgression<AlexandrosProjectedState> {
    progress(state: AlexandrosProjectedState): GameProgress {
        const best = Math.max(...state.players.map((player) => player.score))
        const built = Math.min(DARK_WALLS, state.walls.length)
        return {
            fraction: Math.min(1, Math.max(built / DARK_WALLS, best / WINNING_SCORE)),
            label: `${DARK_WALLS - built} walls left · best score ${best}`,
            ...(state.walls.length > DARK_WALLS || best >= WINNING_SCORE ? { final: true } : {})
        }
    }
}
