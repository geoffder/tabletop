import type { Point } from '@tabletop/common'
import { cardPowers, isMajor, rankOf } from '@tabletop/gnostica'
import { type CoinFace, coinFace } from './icons.js'
import { CARD_SHORT, squareness } from './geometry.js'
import { coinLook } from './coinLook.svelte.js'
import type { Footprint, Zone } from './slots.js'

// The coins a card shows, as the stickers go: as many as the card's value, three on a major
// arcana, two on royalty and one on the pips, blanks filling out those with fewer powers.
export function coinSlots(cardId: number): (CoinFace | undefined)[] {
    const faces = cardPowers(cardId).map(coinFace)
    if (isMajor(cardId)) return [0, 1, 2].map((index) => faces[index])
    return (rankOf(cardId) ?? 0) > 10 ? [faces[0], undefined] : [faces[0]]
}

// A coin's radius on a card, tarot or square, on the table or in hand: small enough to hide
// little of the art, and to leave room for three large pyramids beside a major arcana's coins
// (slots.spec.ts). The player may set them larger (coinLook, the view menu's Coin size).
export function coinRadius(size: number = coinLook.size): number {
    return CARD_SHORT * 0.095 * size
}
// How far in from the card's edges a coin's centre stands, in coin radii: on a tarot card just
// in from the corner, its rim over the white margin and the black frame rather than the art; on a
// square tile, cut inside the frame, nearly at the edge; between the two on a card changing shape
// as it flies.
function insetOf(card: Upright): number {
    return 1.12 - 0.06 * squareness(card.width, card.height)
}
const STEP = 2.05
// From a coin's centre to its rim, which a pyramid's foot may come up to: the board draws the
// coins over the pyramids.
const CLEAR = 1

// How far a coin's edge (coinLook's thickness) reaches towards the viewer on the table, on a
// table tilted `tilt` (1 seen from above): as far on screen however far the table tilts.
export function coinEdge(tilt: number, size: number = coinLook.size): number {
    return (coinLook.thickness * coinRadius(size)) / tilt
}
// The banner along the foot of a card's art that carries its name, as the tarot art's does.
export const NAME_BAND = 23

// A card's coins run down the left edge of its art from the top corner, as in hand, however the
// card lies on the table, so the eye knows where to find them. A card lying across has its art
// turned a quarter left: the top of its art at its left end and the foot at its right, so its
// coins run along its near edge from the left, set in by their edges' depth so they show on the
// card. Pyramids keep off them (slots.ts), and the board draws them over the pyramids.

// The upright card, before it is turned to lie across.
type Upright = { readonly width: number; readonly height: number }

function liesAcross(card: Footprint): boolean {
    return card.across > card.deep
}

// Each coin's centre on the upright card, as an offset from its centre: x to the right, y down.
// On a card lying across, the art's left edge is the near edge, which the coins' edges, `edge`
// deep (coinEdge), reach towards.
export function coinSpots(card: Upright, count: number, edge = 0, across = false): Point[] {
    const inset = insetOf(card)
    return Array.from({ length: count }, (_, index) => ({
        x: -card.width / 2 + inset * coinRadius() + (across ? edge : 0),
        y: -card.height / 2 + (inset + index * STEP) * coinRadius()
    }))
}

// The corner of the card the coins take, as it lies on the table, at the size the pyramids keep
// clear of (coinLook's placedSize). On a card standing their edges, `edge` deep towards the
// viewer, take room below the column, where they would hide a pyramid's foot in front of them. On
// a card lying across the pyramids keep clear of them as of flat coins: the coins are set in by
// their edges' depth, and may stand over the foot of a pyramid behind them, as the board draws
// them over it.
export function coinZone(
    card: Footprint,
    count: number,
    edge = 0,
    size: number = coinLook.placedSize
): Zone {
    const inset = insetOf({ width: card.across, height: card.deep })
    const radius = coinRadius(size)
    const wide = (inset + CLEAR) * radius
    const long =
        (inset + Math.max(0, count - 1) * STEP + CLEAR) * radius + (liesAcross(card) ? 0 : edge)
    // Turned a quarter left, the art's left edge lies along the near edge of the card.
    return liesAcross(card)
        ? {
              left: -card.across / 2,
              right: -card.across / 2 + long,
              near: -card.deep / 2,
              far: -card.deep / 2 + wide
          }
        : {
              left: -card.across / 2,
              right: -card.across / 2 + wide,
              near: card.deep / 2 - long,
              far: card.deep / 2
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

// A part of the upright card's face, y down from its centre, where it lies on the table: as is,
// or turned a quarter left on a card lying across, the top of its art at its left end.
export function faceZone(
    card: Footprint,
    box: { left: number; right: number; top: number; bottom: number }
): Zone {
    return liesAcross(card)
        ? { left: box.top, right: box.bottom, near: box.left, far: box.right }
        : { left: box.left, right: box.right, near: -box.bottom, far: -box.top }
}
