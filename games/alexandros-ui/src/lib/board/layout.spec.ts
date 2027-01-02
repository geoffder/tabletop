import { describe, expect, it } from 'vitest'
import { emblemAt, LINES, provincesWithin, SPACES } from '@tabletop/alexandros'
import { EMBLEM_FIGURES, placedPath } from './emblems.js'
import {
    centreOf,
    FRAME,
    INRADIUS,
    labelSpace,
    LAND_PATH,
    outlinePath,
    PIECE_RADIUS,
    pointAt,
    towerPoints,
    WALL_WIDTH
} from './layout.js'
import { coinNumberHeight, numberPath } from './numbers.js'

const numbers = (path: string) => (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

describe('the map as drawn', () => {
    it('keeps the land and a figure standing on any corner inside the frame', () => {
        for (const space of SPACES) {
            for (const { x, y } of space.points.map(pointAt)) {
                expect(x - 35.5).toBeGreaterThanOrEqual(FRAME.x)
                expect(y - 35.5).toBeGreaterThanOrEqual(FRAME.y)
                expect(x + 35.5).toBeLessThanOrEqual(FRAME.x + FRAME.width)
                expect(y + 35.5).toBeLessThanOrEqual(FRAME.y + FRAME.height)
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

    it('keeps guards and coins clear of the walls round their space', () => {
        expect(PIECE_RADIUS + WALL_WIDTH / 2).toBeLessThanOrEqual(INRADIUS)
    })

    it('stands towers at the ends of a wall and where it bends, but not where it runs on', () => {
        const [first] = LINES
        const { from, to } = first!
        const [start, end] = [pointAt(from), pointAt(to)]
        const onward = LINES.filter(
            (line) => line.id !== first!.id && [line.from, line.to].includes(to)
        )
        const farEnd = (line: (typeof LINES)[number]) => (line.from === to ? line.to : line.from)
        const isOn = (line: (typeof LINES)[number]) => {
            const far = pointAt(farEnd(line))
            return (
                Math.abs(far.x - end.x - (end.x - start.x)) < 0.01 &&
                Math.abs(far.y - end.y - (end.y - start.y)) < 0.01
            )
        }
        const on = onward.find(isOn)!
        const bend = onward.find((line) => !isOn(line))!
        const sorted = (points: readonly number[]) => points.toSorted((a, b) => a - b)
        expect(sorted(towerPoints([first!.id, on.id]))).toEqual(sorted([from, farEnd(on)]))
        expect(sorted(towerPoints([first!.id, bend.id]))).toEqual(sorted([from, to, farEnd(bend)]))
        expect(towerPoints([first!.id, on.id, bend.id])).toContain(to)
        expect(towerPoints([])).toEqual([])
    })

    it('keeps every number inside its coin', () => {
        const values = Array.from({ length: 80 }, (_, value) => value)
        for (const text of values.flatMap((value) => [`${value}`, `+${value}`])) {
            const at = numbers(numberPath(text, 0, 0, coinNumberHeight(text)))
            for (let index = 0; index < at.length; index += 2) {
                expect(Math.hypot(at[index]!, at[index + 1]!)).toBeLessThan(PIECE_RADIUS - 2)
            }
        }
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
