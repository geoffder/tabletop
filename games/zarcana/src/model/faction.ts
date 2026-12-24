import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { factionFields, HydratedCardFaction } from '@tabletop/card-territory'
import { Visibility } from '@tabletop/common'
import { STOCK } from './board.js'
import { CardId } from './cards.js'

// One player's colour: their pyramids and their hand.
export type Faction = Type.Static<typeof Faction>
export const Faction = Type.Object({
    ...factionFields(STOCK, CardId),
    // The card held out for first place, until the bids are shown; none when holding back.
    bid: Visibility.protect(Type.Optional(CardId), { policy: Visibility.Policy.Owner }),
    // Whether the colour has chosen its bid, or to hold back.
    hasBid: Type.Optional(Type.Boolean()),
    // What its cards shown so far in the bidding were worth, until the seats are settled.
    bidValues: Type.Optional(Type.Array(Type.Integer()))
})

export const ProjectedFaction = Visibility.createProjectionSchema(Faction)
export type ProjectedFaction = Type.Static<typeof ProjectedFaction>
const ProjectedFactionValidator = Compile(ProjectedFaction)

export class HydratedFaction
    extends HydratedCardFaction<typeof ProjectedFaction>
    implements ProjectedFaction
{
    declare bid?: number
    declare hasBid?: boolean
    declare bidValues?: number[]

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }
}
