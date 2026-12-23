import { describe, expect, it } from 'vitest'
import { compose, drawDie, restingOn, turning } from './d12.js'
import { FLAT_VIEW, TILTED_VIEW } from '@tabletop/card-territory-ui'

function centreOf(points: string) {
    const corners = points.split(' ').map((pair) => pair.split(',').map(Number))
    const x = corners.reduce((sum, [cx = 0]) => sum + cx, 0) / corners.length
    const y = corners.reduce((sum, [, cy = 0]) => sum + cy, 0) / corners.length
    return { x, y }
}

describe('the Star Wheel die', () => {
    it('lies with the sign rolled on its top face, upright, in the middle', () => {
        for (let sign = 1; sign <= 12; sign += 1) {
            const faces = drawDie(restingOn(sign), FLAT_VIEW, 10)
            expect(faces).toHaveLength(6)
            const top = faces.find((face) => face.sign === sign)
            expect(top).toBeDefined()
            const { x, y } = centreOf(top?.points ?? '')
            expect(Math.abs(x)).toBeLessThan(0.01)
            expect(Math.abs(y)).toBeLessThan(0.01)
            // The glyph's top points up the screen, unturned.
            expect(top?.glyph).toMatch(/^matrix\((\S+) -?0\.000 -?0\.000 \1 /)
            // The face opposite is hidden; together they make thirteen.
            expect(faces.some((face) => face.sign === 13 - sign)).toBe(false)
        }
    })

    it('shows its top face foreshortened and its near faces from the tilted view', () => {
        const faces = drawDie(restingOn(5), TILTED_VIEW, 10)
        const top = faces.find((face) => face.sign === 5)
        const nearer = faces.filter(
            (face) => centreOf(face.points).y > centreOf(top?.points ?? '').y
        )
        expect(nearer.length).toBeGreaterThan(2)
    })

    it('comes back to rest when its spin runs out', () => {
        const spun = compose(restingOn(3, 0.2), turning([1, 0.6, 0.3], 0))
        expect(drawDie(spun, TILTED_VIEW, 10)).toEqual(drawDie(restingOn(3, 0.2), TILTED_VIEW, 10))
    })
})
