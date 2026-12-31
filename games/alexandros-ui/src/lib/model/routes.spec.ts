import { describe, expect, it } from 'vitest'
import { distanceBetween, linesAlong, POINTS, pointsOnShortestRoutes } from '@tabletop/alexandros'
import {
    linesOnShortestRoutes,
    nextRoute,
    routeThrough,
    shortestRoutes,
    straightestRoute
} from './routes.js'

const FROM = 7 * 32 + 10
const pairs = POINTS.filter((point) => {
    const distance = distanceBetween(FROM, point.id)
    return distance >= 2 && distance <= 5
}).map((point) => point.id)

describe('the way Alexander goes', () => {
    it('is always one of the shortest', () => {
        for (const to of pairs) {
            const route = straightestRoute(FROM, to)
            expect(route[0]).toBe(FROM)
            expect(route.at(-1)).toBe(to)
            expect(linesAlong(route)).toHaveLength(distanceBetween(FROM, to))
        }
    })

    it('goes through any point chosen on another shortest way', () => {
        for (const to of pairs) {
            const route = straightestRoute(FROM, to)
            for (const via of pointsOnShortestRoutes(FROM, to)) {
                const led = routeThrough(route, via)
                expect(led).toContain(via)
                expect(linesAlong(led)).toHaveLength(distanceBetween(FROM, to))
            }
        }
    })

    it('knows every line the ways run along', () => {
        for (const to of pairs) {
            const all = shortestRoutes(FROM, to)
            if (all.length >= 40) continue
            const lines = new Set(all.flatMap((route) => linesAlong(route) ?? []))
            expect(linesOnShortestRoutes(FROM, to)).toEqual(lines)
        }
    })

    it('steps through every way and comes round again', () => {
        for (const to of pairs) {
            const all = shortestRoutes(FROM, to)
            if (all.length >= 40) continue
            const start = straightestRoute(FROM, to)
            const seen = new Set([start.join()])
            let route = nextRoute(start)
            while (route.join() !== start.join()) {
                expect(linesAlong(route)).toHaveLength(distanceBetween(FROM, to))
                seen.add(route.join())
                route = nextRoute(route)
            }
            expect(seen.size).toBe(all.length)
        }
    })
})
