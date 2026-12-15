import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

// Leave the current power unused, or every power left; also declines a free refresh.
export type SkipPower = Type.Static<typeof SkipPower>
export const SkipPower = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.SkipPower),
            playerId: Type.String(),
            factionId: FactionId,
            rest: Type.Boolean()
        })
    ])
)

export const SkipPowerValidator = Compile(SkipPower)

export function isSkipPower(action?: GameAction): action is SkipPower {
    return action?.type === ActionType.SkipPower
}

export class HydratedSkipPower extends HydratableAction<typeof SkipPower> implements SkipPower {
    declare type: ActionType.SkipPower
    declare playerId: string
    declare factionId: number
    declare rest: boolean

    constructor(data: SkipPower) {
        super(data, SkipPowerValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        return state.currentTurn().moonSpace === undefined
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid SkipPower action')
        const turn = state.currentTurn()
        if (turn.frames.length === 0) return
        if (this.rest) turn.frames = []
        else state.advance(1)
    }
}
