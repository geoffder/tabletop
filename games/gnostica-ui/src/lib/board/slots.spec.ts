import { describe, expect, it } from 'vitest'
import { FACINGS, PyramidSize } from '@tabletop/gnostica'
import type { Point } from '@tabletop/common'
import { cardFootprint, cardLayout } from './geometry.js'
import { footprintOf, poseOfFacing } from './placement.js'
import { type Footprint, slotOffsets } from './slots.js'

function reach(card: Footprint, pieces: Footprint[], offsets: Point[]) {
    const boxes = pieces.map((piece, index) => {
        const at = offsets[index] ?? { x: 0, y: 0 }
        return {
            left: at.x - piece.across / 2,
            right: at.x + piece.across / 2,
            near: at.y - piece.deep / 2,
            far: at.y + piece.deep / 2
        }
    })
    let overlap = 0
    boxes.forEach((box, index) => {
        for (const other of boxes.slice(index + 1)) {
            const across = Math.min(box.right, other.right) - Math.max(box.left, other.left)
            const deep = Math.min(box.far, other.far) - Math.max(box.near, other.near)
            if (across > 0 && deep > 0) overlap += across * deep
        }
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
    return { overlap, off }
}

const CARDS = [
    { name: 'tarot card standing', layout: cardLayout(false), space: { x: 1, y: 0 } },
    { name: 'tarot card lying across', layout: cardLayout(false), space: { x: 0, y: 0 } },
    { name: 'square tile', layout: cardLayout(true), space: { x: 0, y: 0 } }
]

describe('a card holding three large pyramids', () => {
    for (const { name, layout, space } of CARDS) {
        it(`fits them on a ${name}, whichever ways they lie`, () => {
            const card = cardFootprint(layout, space)
            const large = (facing: (typeof FACINGS)[number]) =>
                footprintOf(PyramidSize.Large, poseOfFacing(facing), layout.pieceScale)
            for (const a of FACINGS) {
                for (const b of FACINGS) {
                    for (const c of FACINGS) {
                        const pieces = [large(a), large(b), large(c)]
                        const { overlap, off } = reach(card, pieces, slotOffsets(card, pieces))
                        // Within half a percent of one pyramid's room.
                        expect(overlap, `${a} ${b} ${c}`).toBeLessThan(
                            0.005 * pieces[0]!.across * pieces[0]!.deep
                        )
                        expect(off, `${a} ${b} ${c}`).toBeLessThan(0.5)
                    }
                }
            }
        })
    }

    it('stands a lone pyramid in the middle', () => {
        const card = { across: 140, deep: 240 }
        expect(slotOffsets(card, [{ across: 50, deep: 50 }])).toEqual([{ x: 0, y: 0 }])
    })
})
