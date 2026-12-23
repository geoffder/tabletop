import { LINES, StickColor } from '@tabletop/minoa'
import {
    lineEndsOnPlane,
    outwardOf,
    STICK,
    WEDGE,
    type BoardView,
    type PlanePoint
} from './geometry.js'

// A stick as the board draws it: its faces in the order they are painted, each with its fill,
// and the outline of its foot on the board for its shadow and marks. Paths are relative to the
// stick's middle on the board, so a pose can move it.
export type StickLook = {
    // The stick's middle on screen, where it rests.
    at: { x: number; y: number }
    faces: { d: string; fill: string }[]
    // The top's edges that face the light, caught as a bright line, and its colour.
    glint: { d: string; color: string }
    // Its foot on the board, relative to `at`.
    foot: string
    // Its outline from above, the foot raised to its top, for the hit test of a raised stick.
    silhouette: string
}

// Each colour's lit top and the colour its sides darken from: the nestorgames pieces' red, blue,
// yellow and green, and black sticks a soft charcoal so their edges read on the white board.
export const STICK_COLORS: Record<StickColor, string> = {
    [StickColor.Black]: '#2b2c31',
    [StickColor.Red]: '#d83a2c',
    [StickColor.Blue]: '#2e6cd1',
    [StickColor.Yellow]: '#f1c21b',
    [StickColor.Green]: '#2e9e4b'
}

// The plan of a black stick along an inner line: a bar round the line's middle.
export function barPlan(line: number): PlanePoint[] {
    const [a, b] = lineEndsOnPlane(line)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const across = { x: -along.y, y: along.x }
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const half = STICK.length / 2
    const side = STICK.width / 2
    const at = (u: number, v: number) => ({
        x: middle.x + along.x * u + across.x * v,
        y: middle.y + along.y * u + across.y * v
    })
    return [at(-half, -side), at(half, -side), at(half, side), at(-half, side)]
}

// The plan of a coloured piece on an edge line: a trapezoid lying on the line between its posts,
// narrowing outward, its outer corners cut at 60°.
export function wedgePlan(line: number): PlanePoint[] {
    const [a, b] = lineEndsOnPlane(line)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const out = outwardOf(line)
    const slope = 1 / Math.tan(Math.PI / 3)
    const point = (from: PlanePoint, sign: number, depth: number) => {
        const inward = WEDGE.trim + (depth - WEDGE.inner) * slope
        return {
            x: from.x + along.x * sign * inward + out.x * depth,
            y: from.y + along.y * sign * inward + out.y * depth
        }
    }
    return [
        point(a, 1, WEDGE.inner),
        point(b, -1, WEDGE.inner),
        point(b, -1, WEDGE.outer),
        point(a, 1, WEDGE.outer)
    ]
}

export function planOf(line: number): PlanePoint[] {
    return LINES[line].edge ? wedgePlan(line) : barPlan(line)
}

export function heightOf(line: number): number {
    return LINES[line].edge ? WEDGE.height : STICK.height
}

function centreOf(points: readonly PlanePoint[]): PlanePoint {
    return {
        x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
        y: points.reduce((sum, point) => sum + point.y, 0) / points.length
    }
}

// Whether a plan runs clockwise on the plane (y towards the viewer).
function clockwise(points: readonly PlanePoint[]): boolean {
    let sum = 0
    points.forEach((point, index) => {
        const next = points[(index + 1) % points.length]
        sum += point.x * next.y - next.x * point.y
    })
    return sum > 0
}

// The light falls from the far left, high up: a face turned that way is lit, one turned
// towards the viewer's right darker.
const LIGHT = { x: -0.55, y: -0.65 }

// A stick of `color` on `line`, seen in `view`: the sides that face the viewer, then its top.
export function stickLook(line: number, color: StickColor, view: BoardView): StickLook {
    const plan = planOf(line)
    const height = heightOf(line)
    const middle = centreOf(plan)
    const at = view.project(middle)
    // A path through points of the plan, each at its own height, relative to the stick's middle.
    const path = (corners: readonly { point: PlanePoint; lift: number }[]) =>
        corners
            .map(({ point, lift }, index) => {
                const { x, y } = view.project(point, lift)
                return `${index === 0 ? 'M' : 'L'}${trim(x - at.x)} ${trim(y - at.y)}`
            })
            .join(' ') + ' Z'
    const relative = (points: readonly PlanePoint[], lift: number) =>
        path(points.map((point) => ({ point, lift })))
    const base = STICK_COLORS[color]
    const turn = clockwise(plan) ? 1 : -1
    const towards = view.towards
    const sign = view.turned ? -1 : 1
    const faces: { d: string; fill: string }[] = []
    const glints: string[] = []
    plan.forEach((point, index) => {
        const next = plan[(index + 1) % plan.length]
        const length = Math.hypot(next.x - point.x, next.y - point.y)
        // The outward normal of this side.
        const normal = {
            x: (turn * (next.y - point.y)) / length,
            y: (turn * -(next.x - point.x)) / length
        }
        // The light is the viewer's, so it turns with the view.
        const lit = sign * (normal.x * LIGHT.x + normal.y * LIGHT.y)
        if (lit > 0.2) {
            const [from, to] = [view.project(point, height), view.project(next, height)]
            glints.push(
                `M${trim(from.x - at.x)} ${trim(from.y - at.y)}L${trim(to.x - at.x)} ${trim(to.y - at.y)}`
            )
        }
        if (normal.x * towards.x + normal.y * towards.y <= 0.001) return
        faces.push({
            d: path([
                { point, lift: 0 },
                { point: next, lift: 0 },
                { point: next, lift: height },
                { point, lift: height }
            ]),
            fill: shade(base, -0.34 + 0.26 * lit)
        })
    })
    const black = color === StickColor.Black
    faces.push({ d: relative(plan, height), fill: shade(base, black ? 0.16 : 0.12) })
    return {
        at,
        faces,
        glint: { d: glints.join(''), color: shade(base, black ? 0.42 : 0.5) },
        foot: relative(plan, 0),
        silhouette: relative(plan, height)
    }
}

function trim(value: number): number {
    return Math.round(value * 100) / 100
}

// A colour lightened towards white (amount > 0) or darkened towards black (amount < 0).
export function shade(hex: string, amount: number): string {
    const value = Number.parseInt(hex.slice(1), 16)
    const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255]
    const target = amount > 0 ? 255 : 0
    const mixed = channels.map((channel) =>
        Math.round(channel + (target - channel) * Math.min(1, Math.abs(amount)))
    )
    return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}
