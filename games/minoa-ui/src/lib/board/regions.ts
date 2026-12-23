import { POSTS, TRIANGLES, type Region } from '@tabletop/minoa'
import { planeOf, triangleCorners, type BoardView, type PlanePoint } from './geometry.js'

// A region's outline on the plane: the sides of its triangles that no other of its triangles
// shares, chained into loops. One loop per outline, so a tint fills it once without seams
// between its triangles.
export function regionLoops(region: Pick<Region, 'triangles'>): PlanePoint[][] {
    const sides = new Map<string, { from: number; to: number }>()
    const key = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`
    const counts = new Map<string, number>()
    for (const triangle of region.triangles) {
        const posts = orderedPosts(triangle)
        posts.forEach((from, index) => {
            const to = posts[(index + 1) % 3]
            counts.set(key(from, to), (counts.get(key(from, to)) ?? 0) + 1)
            sides.set(`${from}>${to}`, { from, to })
        })
    }
    const outgoing = new Map<number, number[]>()
    for (const { from, to } of sides.values()) {
        if (counts.get(key(from, to)) !== 1) continue
        outgoing.set(from, [...(outgoing.get(from) ?? []), to])
    }
    const loops: PlanePoint[][] = []
    for (const start of outgoing.keys()) {
        while ((outgoing.get(start) ?? []).length > 0) {
            const loop = [start]
            let at = start
            for (;;) {
                const next = outgoing.get(at)?.pop()
                if (next === undefined) throw Error('A region outline closes')
                if (next === start) break
                loop.push(next)
                at = next
            }
            loops.push(loop.map((post) => postPoint(post)))
        }
    }
    return loops
}

// A triangle's posts, clockwise on the plane.
function orderedPosts(triangle: number): number[] {
    const posts = [...TRIANGLES[triangle].posts]
    const [a, b, c] = triangleCorners(triangle)
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
    return cross > 0 ? posts : posts.reverse()
}

function postPoint(post: number): PlanePoint {
    return planeOf(POSTS[post])
}

export function regionPath(region: Pick<Region, 'triangles'>, view: BoardView, height = 0): string {
    return regionLoops(region)
        .map((loop) => view.path(loop, height))
        .join(' ')
}
