import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBid, isBid } from '../actions/bid.js'
import { HydratedRevealBids, isRevealBids, RevealBids } from '../actions/revealBids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedZarcanaGameState } from '../model/gameState.js'
import { beginTurn } from './flow.js'

type BiddingAction = HydratedBid | HydratedRevealBids

// Every bidder holds out a card or holds back at once; when the last has chosen, the bids are
// shown. A bidder with no cards left holds back without being asked.
export class BiddingStateHandler implements MachineStateHandler<
    BiddingAction,
    HydratedZarcanaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedZarcanaGameState>
    ): action is BiddingAction {
        return isBid(action) || isRevealBids(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedZarcanaGameState>
    ): ActionType[] {
        const { gameState: state } = context
        const faction = state.factionOf(playerId)
        return state.bidders.includes(faction.id) && faction.hasBid !== true ? [ActionType.Bid] : []
    }

    enter(context: MachineContext<HydratedZarcanaGameState>) {
        const { gameState: state } = context
        const waiting = state.bidders
            .map((factionId) => state.faction(factionId))
            .filter((faction) => {
                if (faction.handCount === 0) faction.hasBid = true
                return faction.hasBid !== true
            })
        state.activePlayerIds = waiting.map((faction) => faction.playerId)
        if (waiting.length === 0) context.addSystemAction(RevealBids, { revealsInfo: true })
    }

    onAction(
        action: BiddingAction,
        context: MachineContext<HydratedZarcanaGameState>
    ): MachineState {
        const { gameState: state } = context
        if (isBid(action)) return MachineState.Bidding
        const firstId = action.metadata?.firstId
        if (firstId === undefined) return MachineState.Bidding
        state.bidders = []
        state.mandatoryBids = false
        state.turnManager.newFirstPlayer(state.faction(firstId).playerId)
        return beginTurn(state, firstId)
    }
}
