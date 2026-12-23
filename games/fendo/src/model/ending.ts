import * as Type from 'typebox'

export enum EndReason {
    // The last fence closed the open area: every area holds one pawn.
    Enclosed = 'Enclosed',
    // On a 9×9 or 11×11 board, one colour's closed areas came to more than half the board.
    Majority = 'Majority'
}

// How the turn that ended the game ended it, with each colour's closed squares then.
export type GameEnding = Type.Static<typeof GameEnding>
export const GameEnding = Type.Object({
    reason: Type.Enum(EndReason),
    winnerId: Type.String(),
    white: Type.Integer({ minimum: 0 }),
    orange: Type.Integer({ minimum: 0 })
})
