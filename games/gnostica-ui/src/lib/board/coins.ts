import type { Point } from '@tabletop/common'
import { cardPowers, isMajor, type PowerKind, rankOf, type Space } from '@tabletop/gnostica'
import { CARD_SHORT, cardFootprint, type CardLayout } from './geometry.js'
import type { Footprint, Zone } from './slots.js'

// The coins a card shows, as the stickers go: as many as the card's value, three on a major
// arcana, two on royalty and one on the pips, blanks filling out those with fewer powers.
export function coinSlots(cardId: number): (PowerKind | undefined)[] {
    const powers = cardPowers(cardId).map((step) => step.kind)
    if (isMajor(cardId)) return [0, 1, 2].map((index) => powers[index])
    return (rankOf(cardId) ?? 0) > 10 ? [powers[0], undefined] : [powers[0]]
}

// A coin's radius on a card on the table, tarot or square.
export const COIN_RADIUS = CARD_SHORT * 0.1
const INSET = 1.25
const STEP = 2.05
// Past a coin's edge, room for its shadow and a little air before a pyramid.
const CLEAR = 1
// The banner along the foot of a card's art that carries its name, as the tarot art's does.
export const NAME_BAND = 23

// What a card shows on the table is kept where its pyramids need not stand (slots.ts): its name
// in the band along the foot of the art, and its coins in a column up the card's left edge from
// the corner nearest the viewer, above the band where the band runs along that edge. A pyramid
// rises on screen away from the viewer, so pyramids standing beside or behind them never cover
// them. A card lying across has the foot of its art at its right end.
function liesAcross(card: Footprint): boolean {
    return card.across > card.deep
}

function coinsFrom(card: Footprint): number {
    return -card.deep / 2 + (liesAcross(card) ? 0 : NAME_BAND)
}

// Each coin's centre, as an offset from the card's centre on the table: x to the right, y away.
export function coinSpots(card: Footprint, count: number): Point[] {
    const from = coinsFrom(card)
    return Array.from({ length: count }, (_, index) => ({
        x: -card.across / 2 + INSET * COIN_RADIUS,
        y: from + (INSET + index * STEP) * COIN_RADIUS
    }))
}

// The column the coins take, down to the card's near edge.
export function coinZone(card: Footprint, count: number): Zone {
    return {
        left: -card.across / 2,
        right: -card.across / 2 + (INSET + CLEAR) * COIN_RADIUS,
        near: -card.deep / 2,
        far: coinsFrom(card) + (INSET + Math.max(0, count - 1) * STEP + CLEAR) * COIN_RADIUS
    }
}

// The band the card's name takes.
export function nameZone(card: Footprint): Zone {
    const whole = { left: -card.across / 2, right: card.across / 2 }
    return liesAcross(card)
        ? {
              left: card.across / 2 - NAME_BAND,
              right: card.across / 2,
              near: -card.deep / 2,
              far: card.deep / 2
          }
        : { ...whole, near: -card.deep / 2, far: -card.deep / 2 + NAME_BAND }
}

// The coins' centres on the upright card the board draws at a space (board/placement.ts
// cardBox), which is turned `turn` degrees to lie on the table.
export function coinSpotsOnCard(layout: CardLayout, space: Space, count: number, turn: number) {
    const radians = (-turn * Math.PI) / 180
    const cos = Math.round(Math.cos(radians))
    const sin = Math.round(Math.sin(radians))
    return coinSpots(cardFootprint(layout, space), count).map(({ x, y }) => {
        // On the card's flattened plane y runs towards the viewer; then turn back upright.
        const down = -y
        return { x: x * cos - down * sin, y: x * sin + down * cos }
    })
}
