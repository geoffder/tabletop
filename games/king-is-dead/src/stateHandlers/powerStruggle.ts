import type { HydratedAction, MachineContext, MachineStateHandler } from '@tabletop/common'
import {
    type HydratedResolveStruggle,
    isResolveStruggle,
    ResolveStruggle
} from '../actions/resolveStruggle.js'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { endGame, nextTurn } from './turnFlow.js'

type Context = MachineContext<HydratedKingIsDeadGameState>

export class PowerStruggleStateHandler implements MachineStateHandler<
    HydratedResolveStruggle,
    HydratedKingIsDeadGameState
> {
    isValidAction(action: HydratedAction, _context: Context): action is HydratedResolveStruggle {
        return isResolveStruggle(action)
    }

    validActionsForPlayer(_playerId: string, _context: Context): ActionType[] {
        return []
    }

    enter(context: Context) {
        const { gameState } = context
        gameState.activePlayerIds = []
        // The end turns up any plot still held, which no Undo may put back.
        const reveals =
            gameState.isLastStruggle() &&
            gameState.players.some((player) => player.cunningLeft() > 0)
        context.addSystemAction(ResolveStruggle, reveals ? { revealsInfo: true } : {})
    }

    onAction(_action: HydratedResolveStruggle, { gameState }: Context): MachineState {
        return gameState.endReason() === undefined ? nextTurn(gameState) : endGame(gameState)
    }
}
