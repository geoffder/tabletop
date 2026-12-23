import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { SeatColor } from './sticks.js'

export type MinoaPlayerState = Type.Static<typeof MinoaPlayerState>
export const MinoaPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            sticks: SeatColor
        })
    ])
)

export const MinoaPlayerStateValidator = Compile(MinoaPlayerState)

export class HydratedMinoaPlayerState
    extends Hydratable<typeof MinoaPlayerState>
    implements MinoaPlayerState
{
    declare playerId: string
    declare color: Color
    declare sticks: SeatColor

    constructor(data: MinoaPlayerState) {
        super(data, MinoaPlayerStateValidator)
    }
}
