import { type CardId, cardsOf, type Emblem } from './cards.js'
import { emblemAt, type SpaceId } from './geometry.js'

// Cards played to turn out one guard, all with the emblem it stands on.
export const CARDS_TO_TURN_OUT = 2

// The emblems that must be paid for: two for each guard turned out, one for each emblem space no
// guard of the new governor stands on.
export function emblemsDue(
    emblemSpaces: readonly SpaceId[],
    ousted: readonly SpaceId[],
    guarded: readonly SpaceId[]
): Emblem[] {
    const emblem = (space: SpaceId): Emblem[] => {
        const found = emblemAt(space)
        return found === undefined ? [] : [found]
    }
    return [
        ...ousted.flatMap((space) => Array(CARDS_TO_TURN_OUT).fill(emblem(space)).flat()),
        ...emblemSpaces.filter((space) => !guarded.includes(space)).flatMap(emblem)
    ]
}

export function countsByEmblem(emblems: readonly Emblem[]): Map<Emblem, number> {
    const counts = new Map<Emblem, number>()
    for (const emblem of emblems) counts.set(emblem, (counts.get(emblem) ?? 0) + 1)
    return counts
}

// Cards of the hand that pay for the emblems, or nothing if it cannot.
export function payFrom(hand: readonly CardId[], emblems: readonly Emblem[]): CardId[] | undefined {
    const paid: CardId[] = []
    for (const [emblem, count] of countsByEmblem(emblems)) {
        const cards = cardsOf(hand, emblem).toSorted((a, b) => a - b)
        if (cards.length < count) return undefined
        paid.push(...cards.slice(0, count))
    }
    return paid
}

// Half the cards of a takeover, rounded up, go to the player turned out, unless only two play.
export function compensationDue(cardsPlayed: number, playerCount: number): number {
    return playerCount > 2 ? Math.ceil(cardsPlayed / 2) : 0
}
