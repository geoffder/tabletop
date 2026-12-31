import { describe, expect, it } from 'vitest'
import { emblemAt, provincesWithin, SPACES } from '@tabletop/alexandros'
import { EMBLEM_FIGURES, placedPath } from './emblems.js'
import { centreOf, FRAME, labelSpace, LAND_PATH, outlinePath, pointAt } from './layout.js'
import { numberPath } from './numbers.js'

const numbers = (path: string) => (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

describe('the map as drawn', () => {
    it('keeps the land and a figure standing on any corner inside the frame', () => {
        for (const space of SPACES) {
            for (const { x, y } of space.points.map(pointAt)) {
                expect(x - 34).toBeGreaterThanOrEqual(FRAME.x)
                expect(y - 34).toBeGreaterThanOrEqual(FRAME.y)
                expect(x + 34).toBeLessThanOrEqual(FRAME.x + FRAME.width)
                expect(y + 34).toBeLessThanOrEqual(FRAME.y + FRAME.height)
            }
        }
    })

    it('outlines a space by its three sides, and draws in from them', () => {
        const [space] = SPACES
        const outline = outlinePath([space!.id])
        expect(numbers(outline)).toHaveLength(6)
        expect(numbers(outlinePath([space!.id], 8))).toHaveLength(6)
        const centre = centreOf(space!.id)
        const reach = (path: string) => {
            const [x = 0, y = 0] = numbers(path)
            return Math.hypot(x - centre.x, y - centre.y)
        }
        expect(reach(outlinePath([space!.id], 8))).toBeCloseTo(reach(outline) - 16, 0)
    })

    it('outlines the whole land, and every ring closes', () => {
        expect(LAND_PATH.match(/Z/g)?.length).toBe(LAND_PATH.match(/M/g)?.length)
    })

    it('writes a province’s worth on open ground', () => {
        const [province] = provincesWithin(new Set()).provinces
        const label = labelSpace(province!.spaces)
        expect(label !== undefined && emblemAt(label)).toBeFalsy()
    })

    it('moves a figure without changing its shape', () => {
        const { fill } = EMBLEM_FIGURES.temple
        const before = numbers(fill)
        const after = numbers(placedPath(fill, 100, 200, 0.5))
        expect(after).toHaveLength(before.length)
        after.forEach((value, index) => {
            const base = index % 2 === 0 ? 100 : 200
            expect(value).toBeCloseTo((before[index] ?? 0) * 0.5 + base, 0)
        })
    })

    it('centres a number on its point', () => {
        const xs = numbers(numberPath(8, 50, 60, 30)).filter((_, index) => index % 2 === 0)
        expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(50, -0.5)
    })
})
