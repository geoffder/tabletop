import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { factionFields, HydratedCardFaction } from '@tabletop/card-territory'
import { Visibility } from '@tabletop/common'
import { CardId, HAND_LIMIT } from './cards.js'
import { MAX_FACTIONS, STOCK } from './pyramids.js'

export const ZodiacSegment = Type.Integer({ minimum: 1, maximum: 12 })

// One colour at the table: its pyramids, its hand, and the player who controls it. A player
// has one colour, or two in the two-player variant.
export type Faction = Type.Static<typeof Faction>
export const Faction = Type.Object({
    ...factionFields(STOCK, CardId, HAND_LIMIT),
    // Colours on one team win together; without teams each colour is its own.
    team: Type.Integer({ minimum: 0, maximum: MAX_FACTIONS - 1 }),
    // Which of its player's seats the colour takes: 1 for the colour a two-colour player moves
    // second, after every player's first.
    playerSeat: Type.Integer({ minimum: 0, maximum: 1 }),
    // The card bid face down for first place, until the bids are revealed.
    bid: Visibility.protect(Type.Optional(CardId), { policy: Visibility.Policy.Owner }),
    hasBid: Type.Optional(Type.Boolean()),
    eliminated: Type.Optional(Type.Boolean()),
    // The Star Wheel segment the colour's zodiac pyramid stands on.
    zodiac: Type.Optional(ZodiacSegment)
})

export const ProjectedFaction = Visibility.createProjectionSchema(Faction)
export type ProjectedFaction = Type.Static<typeof ProjectedFaction>
const ProjectedFactionValidator = Compile(ProjectedFaction)

export class HydratedFaction
    extends HydratedCardFaction<typeof ProjectedFaction>
    implements ProjectedFaction
{
    declare team: number
    declare playerSeat: number
    declare bid?: number
    declare hasBid?: boolean
    declare eliminated?: boolean
    declare zodiac?: number

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }

    override addToHand(cardIds: readonly number[]) {
        if (this.handCount + cardIds.length > HAND_LIMIT) {
            throw Error(`Colour ${this.id} would hold too many cards`)
        }
        super.addToHand(cardIds)
    }

    override room(limit: number = HAND_LIMIT): number {
        return super.room(limit)
    }

    isActive(): boolean {
        return this.eliminated !== true
    }
}
