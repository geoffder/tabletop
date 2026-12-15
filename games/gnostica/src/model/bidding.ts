import { assertExists } from '@tabletop/common'
import { bidStrength } from './cards.js'

export type BidEntry = { factionId: number; cardId: number; team: number }

export type BidOutcome = { tie: true } | { tie: false; seats: number[] }

function compareStrengths(a: readonly number[], b: readonly number[]): number {
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
        const difference = (a[index] ?? -1) - (b[index] ?? -1)
        if (difference !== 0) return difference
    }
    return 0
}

// `startingSeats` in clockwise order: a tie among losing bids goes to whoever sits first to
// the left of (after) the winner.
function byBid(
    bids: readonly BidEntry[],
    startingSeats: readonly number[],
    winner: number
): number[] {
    const winnerSeat = startingSeats.indexOf(winner)
    const distance = (factionId: number) =>
        (startingSeats.indexOf(factionId) - winnerSeat + startingSeats.length) %
        startingSeats.length
    return [...bids]
        .sort(
            (a, b) =>
                bidStrength(b.cardId) - bidStrength(a.cardId) ||
                distance(a.factionId) - distance(b.factionId)
        )
        .map((bid) => bid.factionId)
}

// Every colour for itself: the highest bid goes first and the rest follow by bid.
function soloOutcome(bids: readonly BidEntry[], startingSeats: readonly number[]): BidOutcome {
    const best = Math.max(...bids.map((bid) => bidStrength(bid.cardId)))
    const top = bids.filter((bid) => bidStrength(bid.cardId) === best)
    if (top.length > 1) return { tie: true }
    const [winner] = top
    assertExists(winner, 'A winning bid')
    return { tie: false, seats: byBid(bids, startingSeats, winner.factionId) }
}

// Teams compare their bids best card first; within a team, colours sit by their own bids, and
// the teams' colours alternate round the table.
function teamOutcome(bids: readonly BidEntry[], startingSeats: readonly number[]): BidOutcome {
    const teams = [...new Set(bids.map((bid) => bid.team))].map((team) => {
        const members = bids.filter((bid) => bid.team === team)
        const strengths = members.map((bid) => bidStrength(bid.cardId)).sort((a, b) => b - a)
        return { team, members, strengths }
    })
    teams.sort((a, b) => compareStrengths(b.strengths, a.strengths))
    const [first, second] = teams
    assertExists(first, 'A team bids')
    if (second && compareStrengths(first.strengths, second.strengths) === 0) return { tie: true }
    const leader = first.members.reduce((best, bid) =>
        bidStrength(bid.cardId) > bidStrength(best.cardId) ? bid : best
    )
    const orders = teams.map((team) => byBid(team.members, startingSeats, leader.factionId))
    const seats: number[] = []
    const rounds = Math.max(...orders.map((order) => order.length))
    for (let round = 0; round < rounds; round++) {
        for (const order of orders) {
            const factionId = order[round]
            if (factionId !== undefined) seats.push(factionId)
        }
    }
    return { tie: false, seats }
}

export function bidOutcome(
    bids: readonly BidEntry[],
    startingSeats: readonly number[],
    teamed: boolean
): BidOutcome {
    return teamed ? teamOutcome(bids, startingSeats) : soloOutcome(bids, startingSeats)
}
