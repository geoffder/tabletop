// Where a card of a fanned hand lies: its middle across the tray, how far below the highest card,
// and its turn in degrees.
export type FanPlace = { x: number; y: number; turn: number }

// The most a card shows beside the next, by its width.
const LOOSEST = 1.02
const MOST_TURN = 5
const TURN_PER_CARD = 1.1

// `pairs` marks a card that lies just behind the one before it, being the same.
export function fanOf(pairs: readonly boolean[], width: number, cardWidth: number): FanPlace[] {
    const steps = pairs.map((paired, index): number => (index === 0 ? 0 : paired ? 0.16 : 1))
    const units = steps.reduce((sum, step) => sum + step, 0)
    const edge = Math.min(MOST_TURN, units * TURN_PER_CARD)
    const step = units === 0 ? 0 : Math.min(cardWidth * LOOSEST, (width - cardWidth * 1.08) / units)
    const reach = (step * units) / 2
    let x = width / 2 - reach
    return steps.map((units) => {
        x += units * step
        const across = reach === 0 ? 0 : (x - width / 2) / reach
        return {
            x,
            y: (reach * Math.tan((edge * Math.PI) / 180) * across ** 2) / 2,
            turn: edge * across
        }
    })
}
