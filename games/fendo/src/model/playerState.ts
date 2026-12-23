import { Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { PawnColor } from './board.js'
import { FEWEST_PAWNS, PAWNS_PER_COLOR } from './sets.js'

// A player plays the pawns of one colour, White or Orange: seven, or fewer under a handicap.
export type FendoPlayerState = Type.Static<typeof FendoPlayerState>
export const FendoPlayerState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(PlayerState, ['color']),
        Type.Object({
            color: PawnColor,
            pawnCount: Type.Integer({ minimum: FEWEST_PAWNS, maximum: PAWNS_PER_COLOR })
        })
    ])
)

export const FendoPlayerStateValidator = Compile(FendoPlayerState)

export class HydratedFendoPlayerState
    extends Hydratable<typeof FendoPlayerState>
    implements FendoPlayerState
{
    declare playerId: string
    declare color: PawnColor
    declare pawnCount: number

    constructor(data: FendoPlayerState) {
        super(data, FendoPlayerStateValidator)
    }
}
