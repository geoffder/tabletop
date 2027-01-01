import type { GameProgress, GameProgression } from '@tabletop/common'
import type { KingIsDeadProjectedState } from '../model/gameState.js'
import { REGIONS } from '../model/map.js'

export class KingIsDeadProgression implements GameProgression<KingIsDeadProjectedState> {
    progress({ struggles, undecided }: KingIsDeadProjectedState): GameProgress {
        return {
            fraction: struggles.length / REGIONS.length,
            label: `${struggles.length} of ${REGIONS.length} regions decided`,
            ...(undecided.length <= 1 ? { final: true } : {})
        }
    }
}
