import { LINES, POSTS, TRIANGLES, type StickColor } from '@tabletop/minoa'
import {
    HUB,
    lineEndsOnPlane,
    NOTCH,
    planeOf,
    SPACING,
    triangleCentre,
    WALL,
    WATER_LEVEL,
    type BoardView,
    type PlanePoint
} from './geometry.js'
import type { Flooded } from './water.js'

// The water of a filled region as it meets the pieces round and in it. The surface stands at
// WATER_LEVEL, so the foot of every wall, gate and hub that faces the viewer across the water is
// under it, and a faint line marks where the surface meets each. A gate's notch holds water to
// the same level. While the region fills, a jet shoots in over each notch.

// The water of one pool, by its key and colour.
export type PoolWater = { pool: string; color: StickColor }
// A face of a piece under a pool's water, and its water line.
export type Submerged = { key: string; water: PoolWater; face: string; line: string }
// The water in a gate's notch; the jet forced out through it as the pool fills, falling onto the
// board inside; and where on screen the jet lands.
export type Inlet = {
    key: string
    water: PoolWater
    notch: string
    jet: string
    landing: { x: number; y: number }
}

const unit = (from: PlanePoint, to: PlanePoint) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}
const plus = (point: PlanePoint, by: PlanePoint, times: number) => ({
    x: point.x + by.x * times,
    y: point.y + by.y * times
})
const dot = (a: PlanePoint, b: PlanePoint) => a.x * b.x + a.y * b.y

// Away from a line, towards a triangle beside it.
function towardsTriangle(line: number, triangle: number): PlanePoint {
    const [a, b] = lineEndsOnPlane(line)
    const along = unit(a, b)
    const normal = { x: -along.y, y: along.x }
    const centre = triangleCentre(triangle)
    return dot(normal, { x: centre.x - a.x, y: centre.y - a.y }) < 0
        ? { x: -normal.x, y: -normal.y }
        : normal
}

// A vertical face between two points of the plane, from the board up to the water.
function face(from: PlanePoint, to: PlanePoint, view: BoardView): { face: string; line: string } {
    const points = [
        view.project(from),
        view.project(to),
        view.project(to, WATER_LEVEL),
        view.project(from, WATER_LEVEL)
    ]
    return {
        face: path(points),
        line: `M${round(points[3].x)} ${round(points[3].y)}L${round(points[2].x)} ${round(points[2].y)}`
    }
}

function water(flooded: Flooded, triangle: number): PoolWater | undefined {
    const lying = flooded.get(triangle)
    if (lying === undefined || lying.color === 'dry') return undefined
    return { pool: lying.pool, color: lying.color }
}

// The faces of the stick on `line` that stand in water facing the viewer: its side towards each
// flooded triangle beside it, if that triangle lies in front of it.
export function stickSubmerged(line: number, flooded: Flooded, view: BoardView): Submerged[] {
    const [a, b] = lineEndsOnPlane(line)
    const along = unit(a, b)
    return LINES[line].triangles.flatMap((triangle) => {
        const wet = water(flooded, triangle)
        if (wet === undefined) return []
        const out = towardsTriangle(line, triangle)
        if (dot(out, view.towards) <= 0) return []
        const from = plus(plus(a, along, HUB.apothem), out, WALL.width / 2)
        const to = plus(plus(b, along, -HUB.apothem), out, WALL.width / 2)
        const submerged = face(from, to, view)
        if (!LINES[line].edge) return [{ key: `${line}:${triangle}`, water: wet, ...submerged }]
        // A gate's water runs on into its notch: no line where the surface meets the notch.
        const middle = plus({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, out, WALL.width / 2)
        const half = notchHalfWidth()
        const level = (point: PlanePoint) => view.project(point, WATER_LEVEL)
        const ends = [from, plus(middle, along, -half), plus(middle, along, half), to].map(level)
        const line2 = `M${round(ends[0].x)} ${round(ends[0].y)}L${round(ends[1].x)} ${round(ends[1].y)}M${round(ends[2].x)} ${round(ends[2].y)}L${round(ends[3].x)} ${round(ends[3].y)}`
        return [{ key: `${line}:${triangle}`, water: wet, face: submerged.face, line: line2 }]
    })
}

// The faces of the hub at `post` that stand in water facing the viewer, as one band for each
// colour of water round it: on each line from it that holds no stick, the half of its face on the
// side of each flooded triangle there. Joined round the hub, so no seams show between faces.
export function hubSubmerged(
    post: number,
    flooded: Flooded,
    taken: ReadonlySet<number>,
    view: BoardView
): Submerged[] {
    const centre = planeOf(POSTS[post])
    // Each half face as a span of the hub's outline, in sixths of a turn from x towards y: a
    // face's middle at a line's direction, its corners half a sixth either side.
    const spans = new Map<string, { water: PoolWater; steps: Set<number> }>()
    for (const line of LINES) {
        if ((line.from !== post && line.to !== post) || taken.has(line.index)) continue
        const [a, b] = lineEndsOnPlane(line.index)
        const outward = line.from === post ? unit(a, b) : unit(b, a)
        if (dot(outward, view.towards) <= 0) continue
        const direction = Math.round((Math.atan2(outward.y, outward.x) * 6) / Math.PI)
        for (const triangle of line.triangles) {
            const wet = water(flooded, triangle)
            if (wet === undefined || !TRIANGLES[triangle].posts.includes(post)) continue
            const across = towardsTriangle(line.index, triangle)
            // Which way round the hub the triangle lies from the line.
            const turn = Math.sign(outward.x * across.y - outward.y * across.x)
            const span = spans.get(wet.color) ?? { water: wet, steps: new Set<number>() }
            // Twelfths of a turn: the face's middle and the corner towards the triangle.
            span.steps.add(mod12(direction + (turn > 0 ? 0 : -1)))
            spans.set(wet.color, span)
        }
    }
    return [...spans].flatMap(([color, { water: wet, steps }]) =>
        runs(steps).map((run, index) => {
            // Point k of a run is at k twelfths of a turn: a face's middle when even, a corner
            // when odd.
            const points = run.map((step) => {
                const angle = (step * Math.PI) / 6
                const reach = step % 2 === 0 ? HUB.apothem : HUB.apothem / Math.cos(Math.PI / 6)
                return {
                    x: centre.x + reach * Math.cos(angle),
                    y: centre.y + reach * Math.sin(angle)
                }
            })
            const base = points.map((point) => view.project(point))
            const top = points.map((point) => view.project(point, WATER_LEVEL))
            return {
                key: `${post}:${color}:${index}`,
                water: wet,
                face: path([...base, ...top.toReversed()]),
                line: top
                    .map(
                        (point, at) => `${at === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`
                    )
                    .join('')
            }
        })
    )
}

function mod12(value: number): number {
    return ((value % 12) + 12) % 12
}

// Twelfths of a turn round a hub, each the start of a span one twelfth long, joined into runs of
// the points along them, counted on past a full turn where a run wraps round.
function runs(steps: ReadonlySet<number>): number[][] {
    if (steps.size === 12) return [[...Array(13).keys()]]
    const starts = [...steps].filter((step) => !steps.has(mod12(step - 1)))
    return starts.map((start) => {
        const run = [start]
        let at = start
        while (steps.has(mod12(at))) {
            at += 1
            run.push(at)
        }
        return run
    })
}

// The water standing in the notch of the gate on edge line `line`, and the jet forced out
// through the notch as the region fills.
export function gateInlet(line: number, flooded: Flooded, view: BoardView): Inlet[] {
    const [triangle] = LINES[line].triangles
    const wet = water(flooded, triangle)
    if (wet === undefined) return []
    const [a, b] = lineEndsOnPlane(line)
    const along = unit(a, b)
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const inward = towardsTriangle(line, triangle)
    const half = notchHalfWidth()
    const corner = (u: number, v: number, height: number) =>
        view.project(plus(plus(middle, along, u), inward, v), height)
    const notch = path([
        corner(-half, -WALL.width / 2, WATER_LEVEL),
        corner(half, -WALL.width / 2, WATER_LEVEL),
        corner(half, WALL.width / 2, WATER_LEVEL),
        corner(-half, WALL.width / 2, WATER_LEVEL)
    ])
    // The jet: forced out through the notch by the water behind the gate, level along the notch
    // floor, then falling as it leaves the gate, onto the board inside.
    const from = plus(middle, inward, -WALL.width / 2)
    const level = WALL.height - NOTCH.depth + JET.over
    const points = [
        view.project(from, level),
        ...Array.from({ length: JET.samples + 1 }, (_, index) => {
            const t = index / JET.samples
            return view.project(plus(from, inward, WALL.width + JET.reach * t), level * (1 - t * t))
        })
    ]
    const jet = points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`)
        .join('')
    const landing = points[points.length - 1]
    return [{ key: `${line}`, water: wet, notch, jet, landing }]
}

// The jet out of a notch: how far above the notch floor it runs, how far past the gate it lands,
// and how finely its fall is drawn.
const JET = { over: SPACING * 0.025, reach: SPACING * 0.4, samples: 10 }

// How wide the notch is at the water, either side of its middle: its round floor, NOTCH.width
// across, cut down to its depth from the top.
function notchHalfWidth(): number {
    const radius = NOTCH.width / 2
    const below = radius - NOTCH.depth / 2
    return Math.sqrt(Math.max(radius ** 2 - below ** 2, 0))
}

function path(points: readonly { x: number; y: number }[]): string {
    return (
        points
            .map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`)
            .join(' ') + ' Z'
    )
}

function round(value: number): number {
    return Math.round(value * 100) / 100
}

// The front of the water as a pool fills: an ellipse growing from where each jet lands, as wide
// as the pool needs to be covered from there, and a few smaller ones beside it, starting a little
// later, so the front bulges and merges like poured goo. Ellipses squashed as the board is, so
// they are circles on it. `start` and `span` are fractions of the spread.
export type Blob = {
    key: string
    x: number
    y: number
    rx: number
    ry: number
    start: number
    span: number
}

const LOBES = [
    { dx: -0.9, dy: 0.5, start: 0.06, span: 0.55, size: 0.6 },
    { dx: 0.8, dy: 0.7, start: 0.12, span: 0.6, size: 0.65 },
    { dx: 0.1, dy: -0.8, start: 0.18, span: 0.5, size: 0.55 }
]

export function floodBlobs(
    spots: readonly { x: number; y: number }[],
    landings: readonly { x: number; y: number }[],
    view: BoardView
): Blob[] {
    const squash = view.tilt
    const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
        Math.hypot(a.x - b.x, (a.y - b.y) / squash)
    // As far as the water must reach from the nearest jet to cover the whole pool, so the fronts
    // meet over the farthest spot just as the spread ends.
    const reach =
        Math.max(
            ...spots.map((spot) => Math.min(...landings.map((landing) => distance(spot, landing))))
        ) +
        SPACING * 0.15
    const step = SPACING * 0.22
    return landings.flatMap((landing, index) => [
        {
            key: `${index}`,
            x: landing.x,
            y: landing.y,
            rx: reach,
            ry: reach * squash,
            start: 0,
            span: 1
        },
        ...LOBES.map((lobe, lobeIndex) => {
            const size = reach * lobe.size
            return {
                key: `${index}:${lobeIndex}`,
                x: round(landing.x + lobe.dx * step),
                y: round(landing.y + lobe.dy * step * squash),
                rx: size,
                ry: size * squash,
                start: lobe.start,
                span: lobe.span
            }
        })
    ])
}
