import { type CardId, EMBLEMS, emblemOf } from '@tabletop/alexandros'

// Where a card of a fanned hand lies: its middle across the tray, how far below the highest card,
// and its turn in degrees.
export type FanPlace = { cardId: CardId; x: number; y: number; turn: number }

export const CARD_TALLNESS = 84 / 62

// Cards of one emblem lie closer together than those of two, so each emblem reads as a bunch.
const BUNCHED = 0.42
// The most a card shows beside the next, by its width.
const LOOSEST = 0.66
const MOST_TURN = 9
const TURN_PER_CARD = 1.3

// A hand in the order it is held: by emblem, in their usual order.
export function inHandOrder(cards: readonly CardId[]): CardId[] {
    const rank = (cardId: CardId) => EMBLEMS.indexOf(emblemOf(cardId))
    return cards.toSorted((a, b) => rank(a) - rank(b) || a - b)
}

export function fanOf(cards: readonly CardId[], width: number, cardWidth: number): FanPlace[] {
    const steps = cards.map((cardId, index): number => {
        const before = cards[index - 1]
        if (before === undefined) return 0
        return emblemOf(before) === emblemOf(cardId) ? BUNCHED : 1
    })
    const units = steps.reduce((sum, step) => sum + step, 0)
    const edge = Math.min(MOST_TURN, (cards.length - 1) * TURN_PER_CARD)
    // The outermost cards lean out past their own width.
    const lean = Math.sin(radians(edge)) * cardWidth * CARD_TALLNESS
    const step = units === 0 ? 0 : Math.min(cardWidth * LOOSEST, (width - cardWidth - lean) / units)
    const reach = (step * units) / 2
    let x = width / 2 - reach
    return cards.map((cardId, index) => {
        x += (steps[index] ?? 0) * step
        const across = reach === 0 ? 0 : (x - width / 2) / reach
        return {
            cardId,
            x,
            y: (reach * Math.tan(radians(edge)) * across ** 2) / 2,
            turn: edge * across
        }
    })
}

function radians(degrees: number): number {
    return (degrees * Math.PI) / 180
}
