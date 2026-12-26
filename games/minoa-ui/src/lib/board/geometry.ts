import type { AxialCoordinates, Point } from '@tabletop/common'
import { BOARD_RADIUS, LINES, POSTS, TRIANGLES } from '@tabletop/minoa'
import { TRIAL } from './trial.js'

export const SPACING = 60
// The printed hexagons at the posts, the printed lines, and the sticks lying between the posts,
// in proportion to the nestorgames mat (measured on a photo of the set).
export const DOT_RADIUS = SPACING * 0.115
export const PRINT_WIDTH = SPACING * 0.09
// A black stick is square across, as the wooden sticks are.
export const STICK = {
    length: SPACING * 0.8,
    width: SPACING * 0.14,
    height: SPACING * 0.14
}
// A stone: a long pebble lying on its line, clear of the posts' hexagons.
export const STONE = {
    length: SPACING * 0.7,
    width: SPACING * 0.2,
    height: SPACING * 0.11,
    // On an edge line it lies this far out from the line, where the coloured pieces lie.
    outset: SPACING * 0.07
}
// The coloured pieces lie on the edge line, between its posts, tapering outward: their outer
// side shorter, its corners cut at 60°.
export const WEDGE = {
    inner: -SPACING * 0.05,
    outer: SPACING * 0.19,
    height: SPACING * 0.12,
    // Back from each post at the edge line, clear of its hexagon.
    trim: SPACING * 0.1
}
// The walls-and-water design. Every post is a hexagonal hub, flat towards each of its lines, and
// every wall the same block fitting between two hubs; a gate is a wall in its player's colour.
export const HUB = { apothem: SPACING * 0.13 }
export const WALL = {
    length: SPACING - HUB.apothem * 2,
    width: SPACING * 0.15,
    height: SPACING * 0.15
}
// The notch across a gate's top the water comes in by, as wide as it is round: its floor this far
// below the top. A filled region's water stands half way up it.
export const NOTCH = { width: SPACING * 0.13, depth: SPACING * 0.07 }
// The water stands half way up a gate's notch.
export const WATER_LEVEL = WALL.height - NOTCH.depth / 2
// The white board reaches this far beyond the edge line.
export const BOARD_MARGIN = SPACING * 0.36
// The pipes round the board (board/pipes.ts). The main's and a feed's radius, how far off what
// it lies beside the main lies, a fitting's length along the main, and whether the main lies on
// the mat, just behind the edge's hubs, rather than on the table round its foot.
const PIPES_CLOSE = TRIAL.pipes === 'close'
export const PIPE = PIPES_CLOSE
    ? { main: SPACING * 0.07, feed: SPACING * 0.045, gap: SPACING * 0.01, fitting: SPACING * 0.1 }
    : { main: SPACING * 0.09, feed: SPACING * 0.057, gap: SPACING * 0.01, fitting: SPACING * 0.16 }
export const PIPE_ON_MAT = PIPES_CLOSE
// How far out from the edge line a hub on it reaches: a corner of its hexagon.
const HUB_REACH = HUB.apothem / Math.cos(Math.PI / 6)
// The main's middle, as far off the edge line as it lies.
export const MAIN_OFFSET = (PIPE_ON_MAT ? HUB_REACH : BOARD_MARGIN) + PIPE.gap + PIPE.main
const FRAME_MARGIN = SPACING * 0.06
// A coordinate label's reach either side of where it stands.
const LABEL_HALF = { x: 11, y: 10 }
// The mat's near edge.
export const MAT_SIDE = 5

// The board seen from the near side of the table: depth shrinks to TILT of its length, and
// heights show at the matching fraction.
export const TILT = 0.75

// The board's box in board units: its top-left corner and size, and as the SVG's viewBox.
export type Frame = { viewBox: string; x: number; y: number; width: number; height: number }

// A point on the board's plane in board units, before the tilt: x across, y towards the viewer.
export type PlanePoint = { x: number; y: number }

// A post's place on the plane: rows across the board, r counting down it.
export function planeOf(coords: AxialCoordinates): PlanePoint {
    return { x: SPACING * (coords.q + coords.r / 2), y: SPACING * (Math.sqrt(3) / 2) * coords.r }
}

export class BoardView {
    // How much of a height shows on screen.
    readonly rise: number

    // A turned view sees the board from the far side, half a turn round.
    constructor(
        readonly tilt: number,
        readonly turned = false
    ) {
        this.rise = Math.sqrt(1 - tilt ** 2)
    }

    // A point of the plane on screen, standing `height` above the board.
    project(point: PlanePoint, height = 0): Point {
        const sign = this.turned ? -1 : 1
        return { x: sign * point.x, y: sign * point.y * this.tilt - height * this.rise }
    }

    // A post on screen.
    center(coords: AxialCoordinates): Point {
        return this.project(planeOf(coords))
    }

    // Which way is towards the viewer on the plane.
    get towards(): PlanePoint {
        return { x: 0, y: this.turned ? -1 : 1 }
    }

    height(height: number): number {
        return height * this.rise
    }

    path(points: readonly PlanePoint[], height = 0): string {
        return (
            points
                .map((point, index) => {
                    const { x, y } = this.project(point, height)
                    return `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`
                })
                .join(' ') + ' Z'
        )
    }

    // The board's box: the pipes round the mat and their near side, and the coordinate labels
    // when they show, each side fitted to what lies on that side.
    frame(labels: readonly Point[] = []): Frame {
        const reach = PIPE_ON_MAT ? boardOutline() : offsetHexagon(MAIN_OFFSET + PIPE.main)
        const pipes = reach.map((point) => this.project(point))
        const below = MAT_SIDE
        const points = [
            ...pipes.map((point) => ({ x: point.x, y: point.y + below })),
            ...pipes,
            ...labels.flatMap((at) => [
                { x: at.x - LABEL_HALF.x, y: at.y - LABEL_HALF.y },
                { x: at.x + LABEL_HALF.x, y: at.y + LABEL_HALF.y }
            ])
        ]
        const left = Math.min(...points.map((point) => point.x)) - FRAME_MARGIN
        const right = Math.max(...points.map((point) => point.x)) + FRAME_MARGIN
        const top = Math.min(...points.map((point) => point.y)) - FRAME_MARGIN
        const bottom = Math.max(...points.map((point) => point.y)) + FRAME_MARGIN
        const width = right - left
        const height = bottom - top
        return {
            viewBox: `${round(left)} ${round(top)} ${round(width)} ${round(height)}`,
            x: left,
            y: top,
            width,
            height
        }
    }
}

export function round(value: number): number {
    return Math.round(value * 100) / 100
}

export const VIEWS = {
    tilted: new BoardView(TILT),
    tiltedTurned: new BoardView(TILT, true)
}

export function viewOf(turned: boolean): BoardView {
    return turned ? VIEWS.tiltedTurned : VIEWS.tilted
}

const CORNERS: readonly AxialCoordinates[] = [
    { q: 0, r: -BOARD_RADIUS },
    { q: BOARD_RADIUS, r: -BOARD_RADIUS },
    { q: BOARD_RADIUS, r: 0 },
    { q: 0, r: BOARD_RADIUS },
    { q: -BOARD_RADIUS, r: BOARD_RADIUS },
    { q: -BOARD_RADIUS, r: 0 }
]

// The edge line's six corners, clockwise from the top left.
export function edgeCorners(): PlanePoint[] {
    return CORNERS.map(planeOf)
}

// A hexagon `by` outside the edge line, on the plane.
export function offsetHexagon(by: number): PlanePoint[] {
    // A corner moves out along its bisector, by `by / cos 30°` to stay `by` from each side.
    return edgeCorners().map((corner) => {
        const length = Math.hypot(corner.x, corner.y)
        const scale = (length + by / Math.cos(Math.PI / 6)) / length
        return { x: corner.x * scale, y: corner.y * scale }
    })
}

// The white board's outline on the plane.
export function boardOutline(): PlanePoint[] {
    return offsetHexagon(BOARD_MARGIN)
}

// Where on the plane a line's ends lie.
export function lineEndsOnPlane(line: number): [PlanePoint, PlanePoint] {
    const { from, to } = LINES[line]
    return [planeOf(POSTS[from]), planeOf(POSTS[to])]
}

export function lineMiddle(line: number): PlanePoint {
    const [a, b] = lineEndsOnPlane(line)
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function triangleCorners(triangle: number): PlanePoint[] {
    return TRIANGLES[triangle].posts.map((post) => planeOf(POSTS[post]))
}

export function triangleCentre(triangle: number): PlanePoint {
    const corners = triangleCorners(triangle)
    return {
        x: corners.reduce((sum, point) => sum + point.x, 0) / 3,
        y: corners.reduce((sum, point) => sum + point.y, 0) / 3
    }
}

// The outward unit normal of an edge line: away from the board's centre.
export function outwardOf(line: number): PlanePoint {
    const [a, b] = lineEndsOnPlane(line)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    let normal = { x: (b.y - a.y) / length, y: -(b.x - a.x) / length }
    const middle = lineMiddle(line)
    if (normal.x * middle.x + normal.y * middle.y < 0) normal = { x: -normal.x, y: -normal.y }
    return normal
}

// The patch of board a tap chooses a line from: the line's ends and the centres of the
// triangles beside it, so every point of the board falls to its nearest line. An edge line's
// patch reaches out over the board's margin, where its coloured stick stands.
export function lineHitArea(line: number): PlanePoint[] {
    const [a, b] = lineEndsOnPlane(line)
    const sides = LINES[line].triangles.map(triangleCentre)
    if (!LINES[line].edge) return [a, sides[0], b, sides[1]]
    const out = outwardOf(line)
    const reach = WEDGE.outer + SPACING * 0.1
    const beyond = (point: PlanePoint) => ({
        x: point.x + out.x * reach,
        y: point.y + out.y * reach
    })
    return [a, sides[0], b, beyond(b), beyond(a)]
}
