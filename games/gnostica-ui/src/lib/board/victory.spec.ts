import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { boardView } from '@tabletop/card-territory-ui'
import { PIERCED } from './victory.js'

describe("Gnostica's winning total", () => {
    it('is drawn cleanly from start to end, in its own inks only', () => {
        const effect = PIERCED.behind({ x: 20, y: 30 }, Color.Red, 42, 0.2, 1.5)
        let shown = 0
        for (let t = 0; t <= effect.length + 0.05; t += 1 / 60) {
            effect.draw(
                t,
                (ink, d, opacity = 1) => {
                    expect(effect.inks[ink], `ink ${ink} is its own`).toBeDefined()
                    expect(d).not.toMatch(/NaN|undefined|Infinity/)
                    expect(Number.isFinite(opacity)).toBe(true)
                    if (d !== '' && opacity > 0) shown++
                },
                boardView(false),
                () => undefined
            )
        }
        expect(shown).toBeGreaterThan(20)
    })
})
