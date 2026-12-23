import { LINES, POSTS, StickColor } from '@tabletop/minoa'
import {
    lineEndsOnPlane,
    lineMiddle,
    outwardOf,
    planeOf,
    STICK,
    STONE,
    WALL,
    WEDGE,
    type BoardView,
    type PlanePoint
} from './geometry.js'
import { LOOK_DESIGN, PIECE_LOOKS, type PieceLook } from './stickLooks.js'
import { TRIAL } from './trial.js'

// A stick as the board draws it: its pre-rendered look and shadow, and the outline of its foot on
// the board for its marks. Each is placed from the stick's middle on the board, so a pose can
// move it.
export type StickLook = {
    // The stick's middle on screen, where it rests.
    at: { x: number; y: number }
    body: PieceLook
    shadow: PieceLook
    // Its foot on the board, relative to `at`.
    foot: string
    // Its top, the foot raised to its height, relative to `at`.
    top: string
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

// The plan of a stone: a long pebble round the line's middle, or, on an edge line, a little
// outside it, where the coloured pieces lie.
export function stonePlan(line: number): PlanePoint[] {
    const [a, b] = lineEndsOnPlane(line)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const across = { x: -along.y, y: along.x }
    const out = LINES[line].edge ? outwardOf(line) : { x: 0, y: 0 }
    const middle = {
        x: (a.x + b.x) / 2 + out.x * STONE.outset,
        y: (a.y + b.y) / 2 + out.y * STONE.outset
    }
    const radius = STONE.width / 2
    const half = STONE.length / 2 - radius
    // Round each end in steps of 30°.
    const ends = [1, -1].flatMap((end) =>
        Array.from({ length: 7 }, (_, step) => {
            const angle = -Math.PI / 2 + (Math.PI / 6) * step
            const u = end * (half + radius * Math.cos(angle))
            const v = end * radius * Math.sin(angle)
            return {
                x: middle.x + along.x * u + across.x * v,
                y: middle.y + along.y * u + across.y * v
            }
        })
    )
    return ends
}

// The plan of a wall or gate: a block filling its line between the hubs at its ends.
export function wallPlan(line: number): PlanePoint[] {
    const [a, b] = lineEndsOnPlane(line)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const middle = lineMiddle(line)
    const at = (u: number, v: number) => ({
        x: middle.x + along.x * u - along.y * v,
        y: middle.y + along.y * u + along.x * v
    })
    const half = WALL.length / 2
    const side = WALL.width / 2
    return [at(-half, -side), at(half, -side), at(half, side), at(-half, side)]
}

export function planOf(line: number): PlanePoint[] {
    if (LOOK_DESIGN === 'stone') return stonePlan(line)
    if (LOOK_DESIGN === 'walls') return wallPlan(line)
    return LINES[line].edge ? wedgePlan(line) : barPlan(line)
}

function centreOf(points: readonly PlanePoint[]): PlanePoint {
    return {
        x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
        y: points.reduce((sum, point) => sum + point.y, 0) / points.length
    }
}

// The look's name: its shape, its colour, and which way it lies on screen. A stick or stone lies
// one of three ways, 60° apart from across the board; a wedge faces out of one of the board's six
// sides, the first at 30°. A turned view sees each half a turn round.
function lookName(line: number, color: StickColor, view: BoardView): string {
    const turn = view.turned ? 180 : 0
    if (LOOK_DESIGN === 'walls') return wallsLookName(line, color, turn)
    const [a, b] = lineEndsOnPlane(line)
    const shape = LOOK_DESIGN === 'stone' ? 'stone' : LINES[line].edge ? 'wedge' : 'stick'
    if (shape === 'wedge') {
        const out = outwardOf(line)
        return `wedge-${color.toLowerCase()}-${sixth(Math.atan2(out.y, out.x), turn - 30)}`
    }
    return `${shape}-${color.toLowerCase()}-${sixth(Math.atan2(b.y - a.y, b.x - a.x), turn) % 3}`
}

// A wall or gate lies one of three ways.
function wallsLookName(line: number, color: StickColor, turn: number): string {
    const [a, b] = lineEndsOnPlane(line)
    const way = sixth(Math.atan2(b.y - a.y, b.x - a.x), turn) % 3
    if (!LINES[line].edge) return `wall-black-${way}`
    const shape = TRIAL.gateShape
    if (!TRIAL.gateFaces) return `${shape}-${color.toLowerCase()}-${way}`
    const out = outwardOf(line)
    return `${shape}-${color.toLowerCase()}-${sixth(Math.atan2(out.y, out.x), turn - 30)}`
}

// An angle in radians, turned `turn` degrees more, in sixths of a turn from 0 to 5.
function sixth(angle: number, turn: number): number {
    const degrees = (angle * 180) / Math.PI + turn
    return ((Math.round(degrees / 60) % 6) + 6) % 6
}

// A stick of `color` on `line`, seen in `view`.
export function stickLook(line: number, color: StickColor, view: BoardView): StickLook {
    const plan = planOf(line)
    const at = view.project(centreOf(plan))
    const name = lookName(line, color, view)
    const shape = name.slice(0, name.indexOf('-'))
    const shadow = `${shape}-shadow-${name.slice(name.lastIndexOf('-') + 1)}`
    return {
        at,
        body: PIECE_LOOKS[name],
        shadow: PIECE_LOOKS[shadow],
        foot: footOf(plan, at, view),
        top: footOf(plan, at, view, LOOK_DESIGN === 'walls' ? WALL.height : 0)
    }
}

// The posts' hubs, in the walls-and-water design: part of the board, in the walls' basalt, drawn
// among the sticks.
export type HubLook = {
    post: number
    at: { x: number; y: number }
    body: PieceLook
    shadow: PieceLook
}

export function hubLooks(view: BoardView): HubLook[] {
    if (LOOK_DESIGN !== 'walls') return []
    return POSTS.map((coords, post) => ({
        post,
        at: view.project(planeOf(coords)),
        body: PIECE_LOOKS['hub-hub-0'],
        shadow: PIECE_LOOKS['hub-shadow-0']
    }))
}

function footOf(
    plan: readonly PlanePoint[],
    at: { x: number; y: number },
    view: BoardView,
    height = 0
) {
    return (
        plan
            .map((point, index) => {
                const { x, y } = view.project(point, height)
                return `${index === 0 ? 'M' : 'L'}${trim(x - at.x)} ${trim(y - at.y)}`
            })
            .join(' ') + ' Z'
    )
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
