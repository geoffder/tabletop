// Sealed bids compared at once: the bidders with the strongest bid. One bidder wins; more tie.
// Titles say what a bid's strength is and what a tie leads to.
export function strongestBidders<T>(bids: readonly T[], strength: (bid: T) => number): T[] {
    const best = Math.max(...bids.map(strength))
    return bids.filter((bid) => strength(bid) === best)
}

// Seats in turn order after the bids: `firstId`, who won, then the rest by the strengths each bid
// round by round, a bid above none. Colours level sit in the order they sat after the winner.
export function seatsByBid(
    seats: readonly number[],
    firstId: number,
    strengthsOf: (factionId: number) => readonly number[]
): number[] {
    const first = seats.indexOf(firstId)
    const others = [...seats.slice(first + 1), ...seats.slice(0, first)]
    return [firstId, ...others.toSorted((a, b) => compareStrengths(strengthsOf(b), strengthsOf(a)))]
}

function compareStrengths(a: readonly number[], b: readonly number[]): number {
    for (let round = 0; round < Math.max(a.length, b.length); round++) {
        const difference = (a[round] ?? -1) - (b[round] ?? -1)
        if (difference !== 0) return difference
    }
    return 0
}
