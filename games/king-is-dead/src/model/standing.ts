import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'
import { Faction, type FactionCounts, FACTIONS } from './factions.js'
import { powerRanking, type RankedFaction, type Struggle } from './struggles.js'

export enum EndReason {
    Invasion = 'invasion',
    Coronation = 'coronation'
}

// What told the winner from the others.
export enum Decider {
    // The most followers of the strongest faction, or the most sets.
    Followers = 'followers',
    SecondFaction = 'secondFaction',
    Plot = 'plot',
    CardsPlayed = 'cardsPlayed',
    LatestCard = 'latestCard',
    Nothing = 'nothing'
}

// The plotter's card, turned up as the game ends, counts as a follower of a faction.
export type RevealedPlot = Type.Static<typeof RevealedPlot>
export const RevealedPlot = Type.Object({ playerId: Type.String(), faction: Type.Enum(Faction) })

export type Contender = {
    playerId: string
    court: FactionCounts
    cardsLeft: number
    latestPlay?: number
}

export type Team = readonly Contender[]

export type Standing = {
    reason: EndReason
    ranking: readonly RankedFaction[]
    plot?: RevealedPlot
    winners: readonly Team[]
    decidedBy: Decider
}

type Ending = { struggles: readonly Struggle[]; teams: readonly Team[]; plotterId?: string }

export function setsIn(counts: FactionCounts): number {
    return Math.min(...Object.values(counts))
}

// What a team has at court between them.
export function teamCourt(team: Team): FactionCounts {
    return team.reduce<FactionCounts>(
        (total, { court }) => ({
            scottish: total.scottish + court.scottish,
            welsh: total.welsh + court.welsh,
            english: total.english + court.english
        }),
        { scottish: 0, welsh: 0, english: 0 }
    )
}

function highest<T>(items: readonly T[], value: (item: T) => number): T[] {
    const best = Math.max(...items.map(value))
    return items.filter((item) => value(item) === best)
}

function latestPlayOf(team: Team): number {
    return Math.max(...team.map(({ latestPlay }) => latestPlay ?? 0))
}

export function standingOf(reason: EndReason, ending: Ending): Standing {
    return reason === EndReason.Invasion ? invasion(ending) : coronation(ending)
}

function invasion({ struggles, teams, plotterId }: Ending): Standing {
    const plot = plotFor(teams, plotterId, (team) => {
        const court = teamCourt(team)
        const [scarcest] = FACTIONS.toSorted((a, b) => court[a] - court[b])
        assertExists(scarcest, 'There are three factions')
        return scarcest
    })
    const sets = (team: Team) => {
        const court = teamCourt(team)
        if (plot && team.some(({ playerId }) => playerId === plot.playerId)) {
            court[plot.faction] += 1
        }
        return setsIn(court)
    }
    const ending = { reason: EndReason.Invasion, ranking: powerRanking(struggles), plot }
    const level = highest(teams, sets)
    if (level.length === 1) return { ...ending, winners: level, decidedBy: Decider.Followers }
    const latest = highest(level, latestPlayOf)
    return {
        ...ending,
        winners: latest,
        decidedBy: latest.length === 1 ? Decider.LatestCard : Decider.Nothing
    }
}

function coronation({ struggles, teams, plotterId }: Ending): Standing {
    const ranking = powerRanking(struggles)
    const [strongest, second] = ranking
    assertExists(strongest, 'There are three factions')
    const plot = plotFor(teams, plotterId, () => strongest.faction)
    const ending = { reason: EndReason.Coronation, ranking, plot }
    const support = (faction: Faction) => (contender: Contender) =>
        contender.court[faction] +
        (plot?.playerId === contender.playerId && plot.faction === faction ? 1 : 0)
    const teamsOf = (contenders: readonly Contender[]) =>
        teams.filter((team) => contenders.some((contender) => team.includes(contender)))

    let level = highest(teams.flat(), support(strongest.faction))
    if (teamsOf(level).length === 1) {
        return { ...ending, winners: teamsOf(level), decidedBy: Decider.Followers }
    }
    // Two factions without a region between them are as weak as each other, so neither is second.
    if (second && second.regions > 0) level = highest(level, support(second.faction))
    if (teamsOf(level).length === 1) {
        return { ...ending, winners: teamsOf(level), decidedBy: Decider.SecondFaction }
    }
    const plotters = level.filter(({ playerId }) => playerId === plot?.playerId)
    if (plotters.length > 0) {
        return { ...ending, winners: teamsOf(plotters), decidedBy: Decider.Plot }
    }
    const fewestLeft = highest(
        teamsOf(level),
        (team) => -team.reduce((total, { cardsLeft }) => total + cardsLeft, 0)
    )
    const winners = highest(fewestLeft, (team) => -latestPlayOf(team))
    return {
        ...ending,
        winners,
        decidedBy: winners.length === 1 ? Decider.CardsPlayed : Decider.Nothing
    }
}

function plotFor(
    teams: readonly Team[],
    plotterId: string | undefined,
    best: (team: Team) => Faction
): RevealedPlot | undefined {
    const team = teams.find((members) => members.some(({ playerId }) => playerId === plotterId))
    return team && plotterId !== undefined
        ? { playerId: plotterId, faction: best(team) }
        : undefined
}
