import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, Color, Hydratable, PlayerState, Visibility } from '@tabletop/common'
import { CardId } from './cards.js'
import { SpaceId } from './geometry.js'

export const GUARDS_PER_PLAYER = 4

export type GuardId = Type.Static<typeof GuardId>
export const GuardId = Type.Integer({ minimum: 0, maximum: GUARDS_PER_PLAYER - 1 })

// A guard on the map; those not listed are still in their player's supply.
export type Guard = Type.Static<typeof Guard>
export const Guard = Type.Object({ id: GuardId, spaceId: SpaceId })

export type AlexandrosPlayerState = Type.Static<typeof AlexandrosPlayerState>
export const AlexandrosPlayerState = Type.Object({
    ...PlayerState.properties,
    score: Type.Integer({ minimum: 0 }),
    guards: Type.Array(Guard, { maxItems: GUARDS_PER_PLAYER }),
    hand: Visibility.protect(Type.Array(CardId), { policy: Visibility.Policy.Owner }),
    handCount: Type.Integer({ minimum: 0 })
})

export const ProjectedPlayerState = Visibility.createProjectionSchema(AlexandrosPlayerState)
export type ProjectedPlayerState = Type.Static<typeof ProjectedPlayerState>
const ProjectedPlayerStateValidator = Compile(ProjectedPlayerState)

export class HydratedAlexandrosPlayerState
    extends Hydratable<typeof ProjectedPlayerState>
    implements ProjectedPlayerState
{
    declare playerId: string
    declare color: Color
    declare score: number
    declare guards: Guard[]
    declare hand?: CardId[]
    declare handCount: number

    constructor(data: ProjectedPlayerState) {
        super(data, ProjectedPlayerStateValidator)
    }

    // The guards still to place, the lowest number first.
    guardsInSupply(): GuardId[] {
        const placed = new Set(this.guards.map((guard) => guard.id))
        return Array.from({ length: GUARDS_PER_PLAYER }, (_, id) => id).filter(
            (id) => !placed.has(id)
        )
    }

    holds(cardIds: readonly CardId[]): boolean {
        const { hand } = this
        assertExists(hand, 'Only a player who sees a hand can ask what it holds')
        return (
            new Set(cardIds).size === cardIds.length &&
            cardIds.every((cardId) => hand.includes(cardId))
        )
    }

    addToHand(cardIds: readonly CardId[]) {
        this.hand?.push(...cardIds)
        this.handCount += cardIds.length
    }

    takeFromHand(cardIds: readonly CardId[]) {
        if (!this.holds(cardIds)) throw Error('A card not in the hand cannot be played')
        this.hand = this.hand?.filter((cardId) => !cardIds.includes(cardId))
        this.handCount -= cardIds.length
    }
}
