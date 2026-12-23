import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { Color, Hydratable, Visibility } from '@tabletop/common'
import { CardId, HAND_LIMIT } from './cards.js'
import { FactionId, MAX_FACTIONS } from './pyramids.js'

export const ZodiacSegment = Type.Integer({ minimum: 1, maximum: 12 })

// One colour at the table: its pyramids, its hand, and the player who controls it. A player
// has one colour, or two in the two-player variant.
export type Faction = Type.Static<typeof Faction>
export const Faction = Type.Object({
    id: FactionId,
    playerId: Type.String(),
    color: Type.Enum(Color),
    // Colours on one team win together; without teams each colour is its own.
    team: Type.Integer({ minimum: 0, maximum: MAX_FACTIONS - 1 }),
    // Which of its player's seats the colour takes: 1 for the colour a two-colour player moves
    // second, after every player's first.
    playerSeat: Type.Integer({ minimum: 0, maximum: 1 }),
    hand: Visibility.protect(Type.Array(CardId, { maxItems: HAND_LIMIT }), {
        policy: Visibility.Policy.Owner
    }),
    handCount: Type.Integer({ minimum: 0, maximum: HAND_LIMIT }),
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
    extends Hydratable<typeof ProjectedFaction>
    implements ProjectedFaction
{
    declare id: number
    declare playerId: string
    declare color: Color
    declare team: number
    declare playerSeat: number
    declare hand?: number[]
    declare handCount: number
    declare bid?: number
    declare hasBid?: boolean
    declare eliminated?: boolean
    declare zodiac?: number

    constructor(data: ProjectedFaction) {
        super(data, ProjectedFactionValidator)
    }

    knownHand(): number[] {
        const hand = this.hand
        if (hand === undefined) throw Error(`The hand of colour ${this.id} is hidden`)
        return hand
    }

    holds(cardId: number): boolean {
        return this.knownHand().includes(cardId)
    }

    takeFromHand(cardIds: readonly number[]) {
        const hand = this.knownHand()
        for (const cardId of cardIds) {
            const index = hand.indexOf(cardId)
            if (index < 0) throw Error(`Colour ${this.id} does not hold card ${cardId}`)
            hand.splice(index, 1)
        }
        this.handCount = hand.length
    }

    addToHand(cardIds: readonly number[]) {
        const hand = this.knownHand()
        hand.push(...cardIds)
        if (hand.length > HAND_LIMIT) throw Error(`Colour ${this.id} would hold too many cards`)
        this.handCount = hand.length
    }

    room(): number {
        return HAND_LIMIT - this.handCount
    }

    isActive(): boolean {
        return this.eliminated !== true
    }
}
