import { assertExists } from '@tabletop/common'
import {
    compareStrengths,
    type RevealedBid,
    seatsByBid,
    strongestBidders
} from '@tabletop/card-territory'
import { bidStrength } from './cards.js'

export type BidEntry = RevealedBid & { team: number }

export type BidOutcome = { tie: true } | { tie: false; seats: number[] }

// Every colour by its bid after the winner, a tie among losing bids going to whoever sits first
// to the left of (after) the winner.
function byBid(
    bids: readonly BidEntry[],
    startingSeats: readonly number[],
    winner: number
): number[] {
    const strengths = new Map(bids.map((bid) => [bid.factionId, [bidStrength(bid.cardId)]]))
    return seatsByBid(startingSeats, winner, (factionId) => strengths.get(factionId) ?? [])
}

// Every colour for itself: the highest bid goes first and the rest follow by bid.
function soloOutcome(bids: readonly BidEntry[], startingSeats: readonly number[]): BidOutcome {
    const [winner, tied] = strongestBidders(bids, (bid) => bidStrength(bid.cardId))
    if (tied) return { tie: true }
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
    const order = byBid(bids, startingSeats, leader.factionId)
    const orders = teams.map(({ members }) =>
        order.filter((factionId) => members.some((bid) => bid.factionId === factionId))
    )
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
