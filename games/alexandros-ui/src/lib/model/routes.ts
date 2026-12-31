import { cheapestShortestRoute, pointOf, type PointId } from '@tabletop/alexandros'

function turns(previous: PointId | undefined, at: PointId, next: PointId): boolean {
    if (previous === undefined) return false
    const [a, b, c] = [pointOf(previous), pointOf(at), pointOf(next)]
    return c.x - b.x !== b.x - a.x || c.y - b.y !== b.y - a.y
}

// The way first shown: of the shortest, the one that turns least.
export function straightestRoute(from: PointId, to: PointId): PointId[] {
    return cheapestShortestRoute(from, to, (_line, at, next, previous) =>
        turns(previous, at, next) ? 1 : 0
    ).route
}

// The way led through a point, keeping to the way it was wherever it can.
export function routeThrough(route: readonly PointId[], via: PointId): PointId[] {
    const from = route[0]
    const to = route[route.length - 1]
    if (from === undefined || to === undefined || route.includes(via)) return [...route]
    const kept = new Set(route)
    const price = (_line: number, at: PointId, next: PointId, previous: PointId | undefined) =>
        (kept.has(next) ? 0 : 1) + (turns(previous, at, next) ? 0.1 : 0)
    const out = cheapestShortestRoute(from, via, price).route
    const home = cheapestShortestRoute(via, to, price).route
    return [...out, ...home.slice(1)]
}
