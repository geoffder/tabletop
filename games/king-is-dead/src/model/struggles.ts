import * as Type from 'typebox'
import { Faction, type FactionCounts, FACTIONS } from './factions.js'
import { Region } from './map.js'

export const UNSTABLE = 'unstable'
// So many unstable regions bring the French.
export const INSTABILITY_LIMIT = 3

// What a power struggle leaves in its region: a faction in control, or instability.
export type Outcome = Type.Static<typeof Outcome>
export const Outcome = Type.Union([Type.Enum(Faction), Type.Literal(UNSTABLE)])

export type Struggle = Type.Static<typeof Struggle>
export const Struggle = Type.Object({ region: Type.Enum(Region), outcome: Outcome })

// The faction with the most followers; with a tie for the most, or nobody there, none has control.
export function outcomeFor(counts: FactionCounts): Outcome {
    const most = Math.max(...Object.values(counts))
    const [leader, ...level] = FACTIONS.filter((faction) => counts[faction] === most)
    return most === 0 || leader === undefined || level.length > 0 ? UNSTABLE : leader
}

export type RankedFaction = { faction: Faction; regions: number }

// The factions by power: the most regions first, and of two with as many the one that won a
// struggle last.
export function powerRanking(struggles: readonly Struggle[]): RankedFaction[] {
    const latestWin = (faction: Faction) =>
        struggles.findLastIndex(({ outcome }) => outcome === faction)
    return FACTIONS.map((faction) => ({
        faction,
        regions: struggles.filter(({ outcome }) => outcome === faction).length
    })).toSorted((a, b) => b.regions - a.regions || latestWin(b.faction) - latestWin(a.faction))
}
