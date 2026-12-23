// Sealed bids compared at once: the bidders with the strongest bid. One bidder wins; more tie.
// Titles say what a bid's strength is and what a tie leads to.
export function strongestBidders<T>(bids: readonly T[], strength: (bid: T) => number): T[] {
    const best = Math.max(...bids.map(strength))
    return bids.filter((bid) => strength(bid) === best)
}
