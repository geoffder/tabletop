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
                        expect(effect.paints[layer], `${layer} is painted`).toBeDefined()
                        expect(d).not.toMatch(/NaN|undefined|Infinity/)
                        expect(Number.isFinite(opacity) && Number.isFinite(width)).toBe(true)
                        if (d !== '' && opacity > 0) shown++
                    },
                    boardView(false)
                )
            }
            expect(shown).toBeGreaterThan(20)
        })
    }
})
