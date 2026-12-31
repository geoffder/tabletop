import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { applyUse, checkUse, PowerUse, revealsCards, UseResult } from '../model/uses.js'
import { isTurnFaction } from './acting.js'
import { CarriedPlay, playCarried } from './playCard.js'

// One power of the card being used, or two at once where a card's shortcut allows.
export type UsePower = Type.Static<typeof UsePower>
export const UsePower = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.UsePower),
            playerId: Type.String(),
            factionId: FactionId,
            use: PowerUse,
            metadata: Type.Optional(UseResult)
        }),
        CarriedPlay
    ])
)

export const UsePowerValidator = Compile(UsePower)

export function isUsePower(action?: GameAction): action is UsePower {
    return action?.type === ActionType.UsePower
}

export class HydratedUsePower extends HydratableAction<typeof UsePower> implements UsePower {
    declare type: ActionType.UsePower
    declare playerId: string
    declare factionId: number
    declare use: PowerUse
    declare metadata?: UseResult
    declare play?: number

    constructor(data: UsePower) {
        super(data, UsePowerValidator)
    }

    problem(state: HydratedGnosticaGameState): string | undefined {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return 'It is not your turn'
        if (revealsCards(this.use) && this.revealsInfo !== true) return 'This use reveals cards'
        return checkUse(state, this.use)
    }

    apply(state: HydratedGnosticaGameState) {
        playCarried(state, this)
        const problem = this.problem(state)
        if (problem) throw Error(problem)
        const used = [state.currentStep()?.step, state.combinedStep()]
        const result = applyUse(state, this.use)
        const powers = used.slice(0, result.steps).filter((step) => step !== undefined)
        this.metadata = powers.length > 0 ? { ...result, powers } : result
    }
}
