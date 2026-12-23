import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBid, isBid } from '../actions/bid.js'
import { HydratedRevealBids, isRevealBids, RevealBids } from '../actions/revealBids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedZarkCityGameState } from '../model/gameState.js'

type BiddingAction = HydratedBid | HydratedRevealBids

// Every bidder chooses a number card at once; when the last has, the cards are shown.
export class BiddingStateHandler implements MachineStateHandler<
    BiddingAction,
    HydratedZarkCityGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedZarkCityGameState>
    ): action is BiddingAction {
        return isBid(action) || isRevealBids(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedZarkCityGameState>
    ): ActionType[] {
        const { gameState: state } = context
        const faction = state.factionOf(playerId)
        return state.bidders.includes(faction.id) && faction.hasBid !== true ? [ActionType.Bid] : []
    }

    enter(context: MachineContext<HydratedZarkCityGameState>) {
        const { gameState: state } = context
        const waiting = state.bidders
            .map((factionId) => state.faction(factionId))
            .filter((faction) => faction.hasBid !== true)
        state.activePlayerIds = waiting.map((faction) => faction.playerId)
        if (waiting.length === 0) context.addSystemAction(RevealBids, { revealsInfo: true })
    }

    onAction(
        action: BiddingAction,
        _context: MachineContext<HydratedZarkCityGameState>
    ): MachineState {
        if (isBid(action) || action.metadata?.firstId === undefined) return MachineState.Bidding
        return MachineState.PlacingStarters
    }
}
