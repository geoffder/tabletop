import {
    cheapestShortestRoute,
    distancesFrom,
    type LineId,
    lineJoining,
    pointOf,
    type PointId
} from '@tabletop/alexandros'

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

// Every line some shortest way between two points runs along.
export function linesOnShortestRoutes(from: PointId, to: PointId): Set<LineId> {
    const outward = distancesFrom(from)
    const homeward = distancesFrom(to)
    const total = outward.get(to) ?? 0
    const lines = new Set<LineId>()
    for (const [at, distance] of outward) {
        for (const { to: next } of pointOf(at).ways) {
            if (distance + 1 + (homeward.get(next) ?? Infinity) !== total) continue
            const line = lineJoining(at, next)
            if (line !== undefined) lines.add(line)
        }
    }
    return lines
}

// Across open land the shortest ways run to hundreds; stepping through more than this helps nobody.
const MOST_WAYS = 40

// The shortest ways between two points, in a steady order, up to a limit.
export function shortestRoutes(from: PointId, to: PointId): PointId[][] {
    const homeward = distancesFrom(to)
    const routes: PointId[][] = []
    const walk = (route: PointId[], at: PointId) => {
        if (routes.length >= MOST_WAYS) return
        const left = homeward.get(at) ?? 0
        if (left === 0) {
            routes.push(route)
            return
        }
        for (const { to: next } of pointOf(at).ways) {
            if (homeward.get(next) === left - 1) walk([...route, next], next)
        }
    }
    walk([from], from)
    return routes
}

// The way after the one shown, round and round.
export function nextRoute(route: readonly PointId[]): PointId[] {
    const from = route[0]
    const to = route[route.length - 1]
    if (from === undefined || to === undefined) return [...route]
    const routes = shortestRoutes(from, to)
    const shown = routes.findIndex((candidate) => candidate.join() === route.join())
    return routes[(shown + 1) % routes.length] ?? [...route]
}
