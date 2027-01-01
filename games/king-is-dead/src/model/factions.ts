import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'

export enum Faction {
    Scottish = 'scottish',
    Welsh = 'welsh',
    English = 'english'
}

export const FACTIONS = [Faction.Scottish, Faction.Welsh, Faction.English] as const

export const FOLLOWERS_PER_FACTION = 18
export const FOLLOWER_COUNT = FACTIONS.length * FOLLOWERS_PER_FACTION
// Returned to the box from each faction when two play.
const LEFT_OUT_WITH_TWO = 2

export type FollowerId = Type.Static<typeof FollowerId>
export const FollowerId = Type.Integer({ minimum: 0, maximum: FOLLOWER_COUNT - 1 })

export function factionOf(followerId: FollowerId): Faction {
    const faction = FACTIONS[Math.floor(followerId / FOLLOWERS_PER_FACTION)]
    assertExists(faction, `There is no follower ${followerId}`)
    return faction
}

export type FactionCounts = Type.Static<typeof FactionCounts>
export const FactionCounts = Type.Object({
    [Faction.Scottish]: Type.Integer({ minimum: 0 }),
    [Faction.Welsh]: Type.Integer({ minimum: 0 }),
    [Faction.English]: Type.Integer({ minimum: 0 })
})

export function countFactions(followerIds: readonly FollowerId[]): FactionCounts {
    const counts: FactionCounts = { scottish: 0, welsh: 0, english: 0 }
    for (const followerId of followerIds) counts[factionOf(followerId)] += 1
    return counts
}

// Every follower in a game for so many players.
export function followersFor(playerCount: number): FollowerId[] {
    const used = FOLLOWERS_PER_FACTION - (playerCount === 2 ? LEFT_OUT_WITH_TWO : 0)
    return Array.from({ length: FOLLOWER_COUNT }, (_, id) => id).filter(
        (id) => id % FOLLOWERS_PER_FACTION < used
    )
}
