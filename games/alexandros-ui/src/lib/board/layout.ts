import {
    EMBLEM_SPACES,
    emblemAt,
    type Emblem,
    type LineId,
    lineOf,
    LINES,
    type PointId,
    pointOf,
    spaceOf,
    SPACES,
    type SpaceId
} from '@tabletop/alexandros'
import type { Point } from '@tabletop/common'

// The map drawn: a side of a space is 100 units long.
export const SIDE = 100
export const ROW_HEIGHT = SIDE * Math.sin(Math.PI / 3)
const COLUMN = SIDE / 2

// What stands on a space keeps inside its walls: a circle of this radius touches none of them.
export const WALL_WIDTH = 13
export const INRADIUS = SIDE / (2 * Math.sqrt(3))
export const PIECE_RADIUS = Math.floor(INRADIUS - WALL_WIDTH / 2)

export const FRAME = { x: -36, y: -36, width: 1272, height: 1025 } as const

export function pointAt(id: PointId): Point {
    const { x, y } = pointOf(id)
    return { x: x * COLUMN, y: y * ROW_HEIGHT }
}

export function centreOf(id: SpaceId): Point {
    const corners = spaceOf(id).points.map(pointAt)
    return {
        x: corners.reduce((sum, corner) => sum + corner.x, 0) / 3,
        y: corners.reduce((sum, corner) => sum + corner.y, 0) / 3
    }
}

function at({ x, y }: Point): string {
    return `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`
}

// A space's triangle, drawn in from its sides by `inset`.
export function spacePath(id: SpaceId, inset = 0): string {
    const centre = centreOf(id)
    const keep = 1 - inset / INRADIUS
    const corners = spaceOf(id).points.map((point) => {
        const corner = pointAt(point)
        return at({
            x: centre.x + (corner.x - centre.x) * keep,
            y: centre.y + (corner.y - centre.y) * keep
        })
    })
    return `M${corners.join('L')}Z`
}

export function linePath(id: LineId): string {
    const { from, to } = lineOf(id)
    return `M${at(pointAt(from))}L${at(pointAt(to))}`
}

// Where a tower stands on a wall: at its ends, where it bends and where walls meet, but not where it
// runs straight on.
export function towerPoints(walls: readonly LineId[]): PointId[] {
    const ways = new Map<PointId, Point[]>()
    for (const id of walls) {
        const { from, to } = lineOf(id)
        const [a, b] = [pointOf(from), pointOf(to)]
        ways.set(from, [...(ways.get(from) ?? []), { x: b.x - a.x, y: b.y - a.y }])
        ways.set(to, [...(ways.get(to) ?? []), { x: a.x - b.x, y: a.y - b.y }])
    }
    return [...ways].flatMap(([point, [one, other, more]]) => {
        const straight = one && other && !more && one.x + other.x === 0 && one.y + other.y === 0
        return straight ? [] : [point]
    })
}

// The outline of a group of spaces, each ring drawn in from its edge by `inset`, with holes wound
// the other way.
export function outlinePath(spaces: readonly SpaceId[], inset = 0): string {
    const inside = new Set(spaces)
    // Edges run with the group on their right, keyed by where they start.
    const edges = new Map<PointId, PointId[]>()
    for (const space of spaces) {
        const { points, lines } = spaceOf(space)
        points.forEach((from, index) => {
            const line = lines[index]
            const to = points[(index + 1) % 3]
            if (line === undefined || to === undefined) return
            if (lineOf(line).spaces.every((side) => inside.has(side))) {
                if (lineOf(line).spaces.length === 2) return
            }
            edges.set(from, [...(edges.get(from) ?? []), to])
        })
    }
    const rings: Point[][] = []
    for (;;) {
        const start = [...edges.keys()][0]
        if (start === undefined) break
        const ring: PointId[] = [start]
        let previous: PointId | undefined
        for (let here = start; ;) {
            const ways = edges.get(here) ?? []
            const next = previous === undefined ? ways[0] : sharpestRight(previous, here, ways)
            if (next === undefined) break
            const rest = ways.filter((way) => way !== next)
            if (rest.length > 0) edges.set(here, rest)
            else edges.delete(here)
            if (next === start) break
            ring.push(next)
            previous = here
            here = next
        }
        rings.push(insetRing(ring.map(pointAt), inset))
    }
    return rings.map((ring) => `M${ring.map(at).join('L')}Z`).join('')
}

function turn(a: Point, b: Point, c: Point): number {
    const before = Math.atan2(b.y - a.y, b.x - a.x)
    const after = Math.atan2(c.y - b.y, c.x - b.x)
    let angle = after - before
    while (angle > Math.PI) angle -= 2 * Math.PI
    while (angle <= -Math.PI) angle += 2 * Math.PI
    return angle
}

// Where two corners of the group meet at a point, the ring keeps to the same corner.
function sharpestRight(
    previous: PointId,
    here: PointId,
    ways: readonly PointId[]
): PointId | undefined {
    const from = pointAt(previous)
    const at = pointAt(here)
    return ways.toSorted((a, b) => turn(from, at, pointAt(b)) - turn(from, at, pointAt(a)))[0]
}

function insetRing(ring: readonly Point[], inset: number): Point[] {
    const corners = ring.filter((here, index) => {
        const before = ring[(index + ring.length - 1) % ring.length] ?? here
        const after = ring[(index + 1) % ring.length] ?? here
        return Math.abs(turn(before, here, after)) > 0.01
    })
    if (inset === 0) return corners
    return corners.map((here, index) => {
        const before = corners[(index + corners.length - 1) % corners.length] ?? here
        const after = corners[(index + 1) % corners.length] ?? here
        const into = Math.atan2(here.y - before.y, here.x - before.x)
        const half = turn(before, here, after) / 2
        const reach = inset / Math.cos(half)
        const normal = into + half + Math.PI / 2
        return { x: here.x + Math.cos(normal) * reach, y: here.y + Math.sin(normal) * reach }
    })
}

export const LAND_PATH = outlinePath(SPACES.map((space) => space.id))
export const GRID_PATH = LINES.filter((line) => line.spaces.length === 2)
    .map((line) => linePath(line.id))
    .join('')

export type EmblemTiles = { emblem: Emblem; spaces: readonly SpaceId[] }

export function tilesOf(emblem: Emblem): readonly SpaceId[] {
    return EMBLEM_SPACES.filter((space) => emblemAt(space.id) === emblem).map((space) => space.id)
}

// Where a province's worth is written: the open space nearest its middle, rather than one beside a
// guard.
export function labelSpace(
    spaces: readonly SpaceId[],
    guarded: readonly SpaceId[] = []
): SpaceId | undefined {
    const centres = spaces.map(centreOf)
    const middle = {
        x: centres.reduce((sum, centre) => sum + centre.x, 0) / centres.length,
        y: centres.reduce((sum, centre) => sum + centre.y, 0) / centres.length
    }
    const besideGuard = new Set(
        guarded.flatMap((space) => spaceOf(space).lines.flatMap((line) => lineOf(line).spaces))
    )
    let best: { id: SpaceId; distance: number } | undefined
    for (const id of spaces) {
        if (emblemAt(id) !== undefined) continue
        const centre = centreOf(id)
        const distance =
            Math.hypot(centre.x - middle.x, centre.y - middle.y) + (besideGuard.has(id) ? SIDE : 0)
        if (best === undefined || distance < best.distance) best = { id, distance }
    }
    return best?.id
}
