import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { Pyramid } from '../model/board.js'
import { EndReason, type HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

export enum ChallengeOutcome {
    Won = 'won',
    Failed = 'failed'
}

export type EndTurnMetadata = Type.Static<typeof EndTurnMetadata>
export const EndTurnMetadata = Type.Object({
    score: Type.Integer({ minimum: 0 }),
    challengeOutcome: Type.Optional(Type.Enum(ChallengeOutcome)),
    // A failed challenger's pyramids, back in the stash.
    removed: Type.Optional(Type.Array(Pyramid)),
    // The turn ended in a position seen before.
    repeated: Type.Optional(Type.Boolean()),
    // The game ended with this turn: why, and who won.
    endReason: Type.Optional(Type.Enum(EndReason)),
    winningPlayerIds: Type.Optional(Type.Array(Type.String()))
})

export type EndTurn = Type.Static<typeof EndTurn>
export const EndTurn = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.EndTurn),
            playerId: Type.String(),
            factionId: FactionId,
            // Call a challenge: the colour's next turn is its last.
            challenge: Type.Boolean(),
            metadata: Type.Optional(EndTurnMetadata)
        })
    ])
)

export const EndTurnValidator = Compile(EndTurn)

export function isEndTurn(action?: GameAction): action is EndTurn {
    return action?.type === ActionType.EndTurn
}

export class HydratedEndTurn extends HydratableAction<typeof EndTurn> implements EndTurn {
    declare type: ActionType.EndTurn
    declare playerId: string
    declare factionId: number
    declare challenge: boolean
    declare metadata?: EndTurnMetadata

    constructor(data: EndTurn) {
        super(data, EndTurnValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        return !this.challenge || state.challenge === undefined
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid EndTurn action')
        this.metadata = { score: state.scoreOf(this.factionId) }
    }
}
