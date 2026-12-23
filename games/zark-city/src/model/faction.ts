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
    // The number card chosen face down for first place, until the choices are shown.
    bid: Visibility.protect(Type.Optional(CardId), { policy: Visibility.Policy.Owner }),
    hasBid: Type.Optional(Type.Boolean()),
    // The cards shown for first place so far: the last is the starting card.
    shown: Type.Array(CardId)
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
    declare shown: number[]

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }

    // The card the colour lays first: the last it showed for first place.
    get starter(): number | undefined {
        return this.shown.at(-1)
    }
}
