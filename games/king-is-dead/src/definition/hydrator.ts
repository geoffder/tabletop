import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedPass, isPass } from '../actions/pass.js'
import { HydratedPlayCard, isPlayCard } from '../actions/playCard.js'
import { HydratedResolveStruggle, isResolveStruggle } from '../actions/resolveStruggle.js'
import { HydratedSummonFollower, isSummonFollower } from '../actions/summonFollower.js'
import { HydratedKingIsDeadGameState, type KingIsDeadProjectedState } from '../model/gameState.js'

export class KingIsDeadHydrator implements GameHydrator<
    KingIsDeadProjectedState,
    HydratedKingIsDeadGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        if (isPlayCard(data)) return new HydratedPlayCard(data)
        if (isSummonFollower(data)) return new HydratedSummonFollower(data)
        if (isPass(data)) return new HydratedPass(data)
        if (isResolveStruggle(data)) return new HydratedResolveStruggle(data)
        throw Error(`Unknown action type ${data.type}`)
    }

    hydrateState(state: KingIsDeadProjectedState): HydratedKingIsDeadGameState {
        return new HydratedKingIsDeadGameState(state)
    }
}
