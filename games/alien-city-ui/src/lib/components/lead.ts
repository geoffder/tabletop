// How far the player at `index` is ahead of the next best: none unless they lead outright.
export function leadOf(totals: readonly number[], index: number): number {
    const next = Math.max(...totals.filter((_, other) => other !== index))
    return Math.max(0, totals[index] - next)
}
