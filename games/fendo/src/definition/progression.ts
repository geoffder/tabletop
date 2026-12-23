import { Color, type GameProgress, type GameProgression } from '@tabletop/common'
import { HydratedFendoGameState, type FendoGameState } from '../model/gameState.js'

export class FendoProgression implements GameProgression<FendoGameState> {
    progress(state: FendoGameState): GameProgress {
        const board = new HydratedFendoGameState(state).board
        const territory = board.territory()
        const closed = territory[Color.White] + territory[Color.Orange]
        return {
            fraction: closed / board.geometry.squareCount,
            label: `${closed} of ${board.geometry.squareCount} squares closed`
        }
    }
}
