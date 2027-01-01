import * as Type from 'typebox'
import { Faction, type FactionCounts, FACTIONS, factionOf, FollowerId } from './factions.js'
import { Region, REGIONS } from './map.js'

export const SUPPLY = 'supply'

export type Place = Type.Static<typeof Place>
export const Place = Type.Union([Type.Enum(Region), Type.Literal(SUPPLY)])

// A follower sent somewhere, as a player asks for it.
export type Move = Type.Static<typeof Move>
export const Move = Type.Object({ followerId: FollowerId, to: Place })

// A follower sent from one place to another, as it is recorded.
export type Transfer = Type.Static<typeof Transfer>
export const Transfer = Type.Object({ followerId: FollowerId, from: Place, to: Place })

// What the rules say of a transfer: one follower of a faction is as good as another.
export type FactionTransfer = { faction: Faction; from: Place; to: Place }

export function asFactionTransfer({ followerId, from, to }: Transfer): FactionTransfer {
    return { faction: factionOf(followerId), from, to }
}

// The same for the same followers moved between the same places, in whatever order.
export function transfersKey(transfers: readonly FactionTransfer[]): string {
    return transfers
        .map(({ faction, from, to }) => `${faction}:${from}>${to}`)
        .toSorted()
        .join(' ')
}

// What the transfers leave changed in every region, by faction.
function netChange(transfers: readonly FactionTransfer[]): Map<Region, FactionCounts> {
    const change = new Map<Region, FactionCounts>(
        REGIONS.map((region) => [region, { scottish: 0, welsh: 0, english: 0 }])
    )
    for (const { faction, from, to } of transfers) {
        if (from !== SUPPLY) addTo(change, from, faction, -1)
        if (to !== SUPPLY) addTo(change, to, faction, 1)
    }
    return change
}

function addTo(
    change: ReadonlyMap<Region, FactionCounts>,
    region: Region,
    faction: Faction,
    amount: number
) {
    const counts = change.get(region)
    if (counts) counts[faction] += amount
}

// Whether the second set of transfers puts back exactly what the first changed.
export function undoes(
    first: readonly FactionTransfer[],
    second: readonly FactionTransfer[]
): boolean {
    const [done, undone] = [netChange(first), netChange(second)]
    const pairs = REGIONS.flatMap((region) =>
        FACTIONS.map((faction) => ({
            before: done.get(region)?.[faction] ?? 0,
            after: undone.get(region)?.[faction] ?? 0
        }))
    )
    return (
        pairs.some(({ before }) => before !== 0) &&
        pairs.every(({ before, after }) => before + after === 0)
    )
}
