import type { Point } from '@tabletop/common'

// The convex hull, by Andrew's monotone chain.
export function hull(points: readonly Point[]): Point[] {
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
    const turnsLeft = (o: Point, a: Point, b: Point) =>
        (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x) > 0
    const chain = (list: Point[]) => {
        const result: Point[] = []
        for (const point of list) {
            while (
                result.length >= 2 &&
                !turnsLeft(result[result.length - 2], result[result.length - 1], point)
            ) {
                result.pop()
            }
            result.push(point)
        }
        result.pop()
        return result
    }
    return [...chain(sorted), ...chain(sorted.toReversed())]
}
