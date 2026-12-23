import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedBid, isBid } from '../actions/bid.js'
import { HydratedRevealBids, isRevealBids, RevealBids } from '../actions/revealBids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { EndReason, HydratedGnosticaGameState } from '../model/gameState.js'
import { newTurn } from '../model/turn.js'

type BiddingAction = HydratedBid | HydratedRevealBids

// Every colour lays a bid at once; when the last is down, the bids are revealed.
export class BiddingStateHandler implements MachineStateHandler<
    BiddingAction,
    HydratedGnosticaGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedGnosticaGameState>
    ): action is BiddingAction {
        return isBid(action) || isRevealBids(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGnosticaGameState>
    ): ActionType[] {
        const waiting = context.gameState
            .factionsOf(playerId)
            .some((faction) => faction.hasBid !== true)
        return waiting ? [ActionType.Bid] : []
    }

    enter(context: MachineContext<HydratedGnosticaGameState>) {
        const { gameState: state } = context
        const waiting = state.factions.filter((faction) => faction.hasBid !== true)
        state.activePlayerIds = [...new Set(waiting.map((faction) => faction.playerId))]
        if (waiting.length === 0) context.addSystemAction(RevealBids, { revealsInfo: true })
    }

    onAction(
        action: BiddingAction,
        context: MachineContext<HydratedGnosticaGameState>
    ): MachineState {
        const { gameState: state } = context
        if (isBid(action)) return MachineState.Bidding
        if (action.metadata?.tie) {
            if (state.factions.some((faction) => faction.handCount === 0)) {
                action.metadata.exhausted = true
                // The rules say everyone loses (FAQ #15), but a result has no shared loss: a
                // Draw every player shares is the nearest, and tournaments score it as one.
                state.declareDraw(EndReason.BiddingExhausted)
                return MachineState.EndOfGame
            }
            return MachineState.Bidding
        }
        const last = state.seats.at(-1)
        if (last === undefined) throw Error('The table has seats')
        state.turn = newTurn(last)
        return MachineState.TakingBidCards
    }
}
