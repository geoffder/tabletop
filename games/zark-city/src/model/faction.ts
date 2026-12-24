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
    // The number card bid face down for turn order, until the bids are shown.
    bid: Visibility.protect(Type.Optional(CardId), { policy: Visibility.Policy.Owner }),
    hasBid: Type.Optional(Type.Boolean()),
    // The card bid, once shown, until it is laid to start.
    starter: Type.Optional(CardId)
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
    declare starter?: number

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }
}
