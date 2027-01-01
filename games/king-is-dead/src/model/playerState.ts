import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, Color, Hydratable, PlayerState, Visibility } from '@tabletop/common'
import {
    ActionCard,
    type Card,
    Card as CardSchema,
    CARDS_PER_PLAYER,
    CUNNING_CARDS_PER_PLAYER,
    CunningCard,
    isCunningCard
} from './cards.js'
import { countFactions, type FactionCounts, FollowerId } from './factions.js'

export type KingIsDeadPlayerState = Type.Static<typeof KingIsDeadPlayerState>
export const KingIsDeadPlayerState = Type.Object({
    ...PlayerState.properties,
    court: Type.Array(FollowerId),
    // The cards everybody is dealt alike, so everyone knows who still holds which.
    hand: Type.Array(Type.Enum(ActionCard), { maxItems: CARDS_PER_PLAYER }),
    // Cunning actions, dealt in secret.
    cunning: Visibility.protect(
        Type.Array(Type.Enum(CunningCard), { maxItems: CUNNING_CARDS_PER_PLAYER }),
        { policy: Visibility.Policy.Owner }
    ),
    // The last one played lies on top.
    played: Type.Array(CardSchema, { maxItems: CARDS_PER_PLAYER }),
    // How many cards had been played in the whole game once this player played their latest.
    latestPlay: Type.Optional(Type.Integer({ minimum: 1 }))
})

export const ProjectedPlayerState = Visibility.createProjectionSchema(KingIsDeadPlayerState)
export type ProjectedPlayerState = Type.Static<typeof ProjectedPlayerState>
const ProjectedPlayerStateValidator = Compile(ProjectedPlayerState)

export class HydratedKingIsDeadPlayerState
    extends Hydratable<typeof ProjectedPlayerState>
    implements ProjectedPlayerState
{
    declare playerId: string
    declare color: Color
    declare court: FollowerId[]
    declare hand: ActionCard[]
    declare cunning?: CunningCard[]
    declare played: Card[]
    declare latestPlay?: number

    constructor(data: ProjectedPlayerState) {
        super(data, ProjectedPlayerStateValidator)
    }

    cardsLeft(): number {
        return CARDS_PER_PLAYER - this.played.length
    }

    cunningLeft(): number {
        return this.cardsLeft() - this.hand.length
    }

    // The cunning actions in hand, which only their owner and the host may ask for.
    knownCunning(): readonly CunningCard[] {
        if (this.cunningLeft() === 0) return []
        assertExists(this.cunning, 'Another player’s cunning actions are secret')
        return this.cunning
    }

    holds(card: Card): boolean {
        return isCunningCard(card) ? this.knownCunning().includes(card) : this.hand.includes(card)
    }

    play(card: Card, latestPlay: number) {
        if (isCunningCard(card)) {
            this.cunning = this.cunning?.filter((held) => held !== card)
        } else {
            const index = this.hand.indexOf(card)
            this.hand = this.hand.filter((_, position) => position !== index)
        }
        this.played.push(card)
        this.latestPlay = latestPlay
    }

    topCard(): Card | undefined {
        return this.played.at(-1)
    }

    courtCounts(): FactionCounts {
        return countFactions(this.court)
    }
}
