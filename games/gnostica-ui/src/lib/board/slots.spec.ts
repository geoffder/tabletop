import { describe, expect, it } from 'vitest'
import { COIN_SIZE_RANGE, Facing, FACINGS, PyramidSize } from '@tabletop/gnostica'
import type { Point } from '@tabletop/common'
import { cardFootprint, cardLayout } from './geometry.js'
import { footprintOf, poseOfFacing } from './placement.js'
import { coinZone, nameZone } from './coins.js'
import { type Footprint, slotOffsets, type Zone } from './slots.js'

function reach(card: Footprint, pieces: Footprint[], offsets: Point[], clear?: Zone) {
    const boxes = pieces.map((piece, index) => {
        const at = offsets[index] ?? { x: 0, y: 0 }
        return {
            left: at.x - piece.across / 2,
            right: at.x + piece.across / 2,
            near: at.y - piece.deep / 2,
            far: at.y + piece.deep / 2
        }
    })
    const cover = (box: Zone, other: Zone) => {
        const across = Math.min(box.right, other.right) - Math.max(box.left, other.left)
        const deep = Math.min(box.far, other.far) - Math.max(box.near, other.near)
        return across > 0 && deep > 0 ? across * deep : 0
    }
    let overlap = 0
    let coins = 0
    boxes.forEach((box, index) => {
        if (clear) coins += cover(box, clear)
        for (const other of boxes.slice(index + 1)) overlap += cover(box, other)
    })
    const off = Math.max(
        0,
        ...boxes.flatMap((box) => [
            -card.across / 2 - box.left,
            box.right - card.across / 2,
            -card.deep / 2 - box.near,
            box.far - card.deep / 2
        ])
    )
    return { overlap, coins, off }
}

const CARDS = [
    { name: 'tarot card standing', layout: cardLayout(false), space: { x: 1, y: 0 } },
    { name: 'tarot card lying across', layout: cardLayout(false), space: { x: 0, y: 0 } },
    { name: 'square tile', layout: cardLayout(true), space: { x: 0, y: 0 } }
]

describe('a card holding three large pyramids', () => {
    for (const { name, layout, space } of CARDS) {
        it(`fits them on a ${name} clear of a major's coins, whichever ways they lie`, () => {
            const card = cardFootprint(layout, space)
            const clear = coinZone(card, 3)
            const large = (facing: (typeof FACINGS)[number]) =>
                footprintOf(PyramidSize.Large, poseOfFacing(facing), layout.pieceScale)
            for (const a of FACINGS) {
                for (const b of FACINGS) {
                    for (const c of FACINGS) {
                        const pieces = [large(a), large(b), large(c)]
                        const offsets = slotOffsets(card, pieces, { clear })
                        const { overlap, coins, off } = reach(card, pieces, offsets, clear)
                        // Within half a percent of one pyramid's room.
                        const room = 0.005 * pieces[0]!.across * pieces[0]!.deep
                        expect(overlap, `${a} ${b} ${c}`).toBeLessThan(room)
                        expect(coins, `${a} ${b} ${c}`).toBeLessThan(room)
                        expect(off, `${a} ${b} ${c}`).toBeLessThan(0.5)
                    }
                }
            }
        })
    }

    it('stands a lone pyramid in the middle when it clears the coins', () => {
        const card = { across: 140, deep: 240 }
        expect(slotOffsets(card, [{ across: 50, deep: 50 }], { clear: coinZone(card, 3) })).toEqual(
            [{ x: 0, y: 0 }]
        )
    })

    it('stands a lone pyramid clear of the coins when the middle is not', () => {
        const card = { across: 140, deep: 240 }
        const clear = coinZone(card, 3)
        const pieces = [{ across: 100, deep: 60 }]
        expect(reach(card, pieces, slotOffsets(card, pieces, { clear }), clear).coins).toBe(0)
    })
})

describe("a card's name", () => {
    for (const { name, layout, space } of CARDS) {
        it(`is left clear on a ${name} by one or two pyramids of any size, however they lie`, () => {
            const card = cardFootprint(layout, space)
            const keepOff = { clear: coinZone(card, 3), spare: nameZone(card) }
            const piece = (size: PyramidSize, facing: (typeof FACINGS)[number]) =>
                footprintOf(size, poseOfFacing(facing), layout.pieceScale)
            const SIZES = [PyramidSize.Small, PyramidSize.Medium, PyramidSize.Large]
            for (const a of FACINGS) {
                for (const sizeA of SIZES) {
                    for (const b of FACINGS) {
                        for (const sizeB of SIZES) {
                            const pieces = [piece(sizeA, a), piece(sizeB, b)]
                            const offsets = slotOffsets(card, pieces, keepOff)
                            const { coins } = reach(card, pieces, offsets, keepOff.spare)
                            expect(coins, `${sizeA}${a} ${sizeB}${b}`).toBe(0)
                        }
                    }
                }
            }
        })
    }
})

describe("a major's name on a card lying across", () => {
    // Its name runs up the card's right end, which the coins, at their largest, leave too little
    // room beside for a large pyramid standing: it stands behind them, its peak over the card
    // behind, rather than over the name.
    it('is left clear by a large pyramid standing, the coins at their largest', () => {
        const layout = cardLayout(false)
        const card = cardFootprint(layout, { x: 0, y: 0 })
        const size = COIN_SIZE_RANGE.max
        const keepOff = { clear: coinZone(card, 3, 0, size), spare: nameZone(card), rises: [1.3] }
        const pieces = [footprintOf(PyramidSize.Large, poseOfFacing(Facing.Up), layout.pieceScale)]
        const offsets = slotOffsets(card, pieces, keepOff)
        const seen = pieces.map((piece) => ({ ...piece, deep: piece.deep + 1.3 * piece.across }))
        const shifted = offsets.map((at, index) => ({
            x: at.x,
            y: at.y + (1.3 * (pieces[index]?.across ?? 0)) / 2
        }))
        // Within half a percent of the pyramid's room.
        const room = 0.005 * pieces[0]!.across * pieces[0]!.deep
        expect(reach(card, seen, shifted, keepOff.spare).coins).toBeLessThan(room)
        expect(reach(card, pieces, offsets, keepOff.clear).coins).toBeLessThan(room)
    })
})

describe("thick coins' edges", () => {
    const edge = 6
    it('take room below the column on a card standing', () => {
        const card = { across: 140, deep: 240 }
        const flat = coinZone(card, 3)
        expect(coinZone(card, 3, edge)).toEqual({ ...flat, near: flat.near - edge })
    })

    it('take none on a card lying across, where the coins may stand over a pyramid behind', () => {
        const card = { across: 240, deep: 140 }
        expect(coinZone(card, 3, edge)).toEqual(coinZone(card, 3))
    })
})

describe('a pyramid alone standing aside', () => {
    // Straight above where the pyramid would stand: a rectangle as wide as its foot, rising as
    // high as it is seen to, covers as much of it a short way to either side, but its narrowing
    // top passes beside it.
    const card = { across: 140, deep: 240 }
    const piece = { across: 72, deep: 72 }
    const zone = { left: -10, right: 10, near: 35, far: 55 }
    const rise = 1.3

    it('steps aside so that its narrowing top passes beside what it dodges', () => {
        const [at = { x: 0, y: 0 }] = slotOffsets(card, [piece], {
            rises: [rise],
            tips: [undefined],
            dodge: [zone],
            reach: 0.35
        })
        const near = at.y - piece.deep / 2
        const peak = at.y + piece.deep / 2 + rise * piece.across
        // How far the pyramid as it is seen reaches either way from its middle where it passes
        // the zone's foot; within the search's step.
        const half = (piece.across / 2) * ((peak - zone.near) / (peak - near))
        expect(Math.max(zone.left - (at.x + half), at.x - half - zone.right)).toBeGreaterThan(-1)
    })
})
