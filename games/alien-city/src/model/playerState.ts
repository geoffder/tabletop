import { Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { SideColor, type Side } from './pieces.js'

// A builder caps towers in one colour, White or Black.
export type AlienCityPlayerState = Type.Static<typeof AlienCityPlayerState>
export const AlienCityPlayerState = Type.Evaluate(
    Type.Intersect([Type.Omit(PlayerState, ['color']), Type.Object({ color: SideColor })])
)

export const AlienCityPlayerStateValidator = Compile(AlienCityPlayerState)

export class HydratedAlienCityPlayerState
    extends Hydratable<typeof AlienCityPlayerState>
    implements AlienCityPlayerState
{
    declare playerId: string
    declare color: Side

    constructor(data: AlienCityPlayerState) {
        super(data, AlienCityPlayerStateValidator)
    }
}
