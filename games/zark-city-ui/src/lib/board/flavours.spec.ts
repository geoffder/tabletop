import { describe, expect, it } from 'vitest'
import { PyramidSize } from '@tabletop/card-territory'
import { boardView, type DrawnEffect, type Outline } from '@tabletop/card-territory-ui'
import * as flavours from './flavours.js'

const at = { x: 20, y: 30 }
const to = { x: 260, y: -110 }
const foot: Outline = { kind: 'round', reach: 25 }
const card: Outline = { kind: 'card', width: 140, height: 240, turn: -90 }

const DRAWN: Record<string, DrawnEffect> = {
    exhaust: flavours.exhaust(
        {
            pieceId: 0,
            size: PyramidSize.Medium,
            from: at,
            to,
            start: { kind: 'star', yaw: 0.6, lift: 0 },
            end: { kind: 'star', yaw: 0.6, lift: 0 },
            scale: 1.2
        },
        foot
    ),
    hatching: flavours.hatching(at, 50, foot),
    wings: flavours.wings(at, to, card, '#c00'),
    powerBlock: flavours.powerBlock(
        [
            { at, outline: card },
            { at: to, outline: card }
        ],
        0.3
    )
}

describe("Zark City's own flavours", () => {
    for (const [name, effect] of Object.entries(DRAWN)) {
        it(`draws ${name} cleanly from start to end, on painted layers only`, () => {
            let shown = 0
            for (let t = 0; t <= effect.length + 0.05; t += 1 / 60) {
                effect.draw(
                    t,
                    (layer, d, opacity = 1, width = 1) => {
                        const painted =
                            typeof layer === 'number' ? effect.inks?.[layer] : effect.paints[layer]
                        expect(painted, `${layer} is painted`).toBeDefined()
                        expect(d).not.toMatch(/NaN|undefined|Infinity/)
                        expect(Number.isFinite(opacity) && Number.isFinite(width)).toBe(true)
                        if (d !== '' && opacity > 0) shown++
                    },
                    boardView(false),
                    (index, laid) => {
                        expect(index).toBeLessThan(effect.backs?.length ?? 0)
                        expect(Object.values(laid ?? {}).every(Number.isFinite)).toBe(true)
                    }
                )
            }
            expect(shown).toBeGreaterThan(20)
        })
    }
})

describe("an attack's blades", () => {
    const shooter = (x: number, size: number, near = false) => ({ at: { x, y: 0 }, near, size })
    const target = { x: 100, y: 0 }

    it('fly first from the clearest shot, then the same card, then the largest pyramid', () => {
        const behind = shooter(-100, 3)
        const small = shooter(200, 1)
        const large = shooter(210, 3)
        const near = shooter(130, 1, true)
        const all = [behind, small, large, near]
        const ranked = flavours.shooters(all, [{ x: 0, y: 0 }], target)
        expect(ranked).toEqual([near, large, small, behind])
    })

    it('are dealt round the pyramids in turn, side by side from the same one', () => {
        const from = [
            { x: 0, y: 0 },
            { x: 200, y: 0 }
        ]
        expect(flavours.volley(from, target, 3)).toEqual([from[0], from[1], { x: 0, y: 9 }])
        expect(flavours.volley([], target, 3)).toEqual([])
    })
})
