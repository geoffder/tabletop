import {
    distancesFrom,
    type LineId,
    lineJoining,
    pointOf,
    type PointId,
    type SpaceId
} from './geometry.js'

// A space Alexander may march to, and the corners of it he may stop at.
export type MarchTarget = { spaceId: SpaceId; points: readonly PointId[] }

// The lines a route crosses, or nothing if it leaves the lines of the map.
export function linesAlong(route: readonly PointId[]): LineId[] | undefined {
    const lines: LineId[] = []
    for (const [index, to] of route.entries()) {
        const from = route[index - 1]
        if (from === undefined) continue
        const line = lineJoining(from, to)
        if (line === undefined) return undefined
        lines.push(line)
    }
    return lines
}

// The points some shortest route between two points passes, both ends included.
export function pointsOnShortestRoutes(from: PointId, to: PointId): Set<PointId> {
    const outward = distancesFrom(from)
    const homeward = distancesFrom(to)
    const total = outward.get(to) ?? 0
    const points = new Set<PointId>()
    for (const [point, distance] of outward) {
        if (distance + (homeward.get(point) ?? Infinity) === total) points.add(point)
    }
    return points
}

// Of the shortest routes between two points, the one that costs least, by a price for each step.
export function cheapestShortestRoute(
    from: PointId,
    to: PointId,
    price: (line: LineId, at: PointId, next: PointId, previous: PointId | undefined) => number
): { route: PointId[]; cost: number } {
    const homeward = distancesFrom(to)
    type Best = { route: PointId[]; cost: number }
    // Keyed by the last two points, since a price may ask where the step came from.
    let front = new Map<string, Best>([[`${from}`, { route: [from], cost: 0 }]])
    for (let left = homeward.get(from) ?? 0; left > 0; left--) {
        const next = new Map<string, Best>()
        for (const best of front.values()) {
            const at = best.route[best.route.length - 1]
            if (at === undefined) continue
            for (const way of pointOf(at).ways) {
                if (homeward.get(way.to) !== left - 1) continue
                const cost = best.cost + price(way.line, at, way.to, best.route.at(-2))
                const key = `${at} ${way.to}`
                const known = next.get(key)
                if (known === undefined || cost < known.cost) {
                    next.set(key, { route: [...best.route, way.to], cost })
                }
            }
        }
        front = next
    }
    let cheapest: Best | undefined
    for (const best of front.values()) {
        if (cheapest === undefined || best.cost < cheapest.cost) cheapest = best
    }
    if (cheapest === undefined) throw Error(`No way leads from ${from} to ${to}`)
    return cheapest
}

// The fewest walls a shortest route between two points must add.
export function fewestNewWalls(from: PointId, to: PointId, walls: ReadonlySet<LineId>): number {
    return cheapestShortestRoute(from, to, (line) => (walls.has(line) ? 0 : 1)).cost
}
