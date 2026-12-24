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
    declare bidValues?: number[]

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }
}
