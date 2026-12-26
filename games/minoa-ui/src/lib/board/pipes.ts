import { LINES } from '@tabletop/minoa'
import {
    lineMiddle,
    MAIN_OFFSET,
    NOTCH,
    offsetHexagon,
    outwardOf,
    PIPE,
    round,
    WALL,
    type BoardView,
    type PlanePoint
} from './geometry.js'

// The water's source round the board. A main lies on the mat just behind the edge's hubs, and
// from a fitting on it a short feed runs level to each slot on the edge and into the notch of the
// gate there, so the water forced out through a gate's notch is seen to come from it.

// A run of pipe on screen: its middle, its radius, and whether it lies on the viewer's side of
// the board, drawn over what lies behind it.
export type PipeRun = { key: string; d: string; radius: number; near: boolean }

function screenPath(points: readonly PlanePoint[], height: number, view: BoardView): string {
    return points
        .map((point, index) => {
            const { x, y } = view.project(point, height)
            return `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`
        })
        .join(' ')
}

function facesViewer(out: PlanePoint, view: BoardView): boolean {
    return out.x * view.towards.x + out.y * view.towards.y > 0
}

// The main rests on the mat: its middle its radius above it.
const MAIN_HEIGHT = PIPE.main

function feedLines() {
    return LINES.filter((line) => line.edge).map((line) => ({
        index: line.index,
        middle: lineMiddle(line.index),
        out: outwardOf(line.index)
    }))
}

const at = (middle: PlanePoint, out: PlanePoint, by: number) => ({
    x: middle.x + out.x * by,
    y: middle.y + out.y * by
})

// The main, side by side from corner to corner.
export function mainRuns(view: BoardView): PipeRun[] {
    const corners = offsetHexagon(MAIN_OFFSET)
    return corners.map((corner, index) => {
        const next = corners[(index + 1) % corners.length]
        const middle = { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 }
        const length = Math.hypot(middle.x, middle.y)
        return {
            key: `main-${index}`,
            d: screenPath([corner, next], MAIN_HEIGHT, view),
            radius: PIPE.main,
            near: facesViewer({ x: middle.x / length, y: middle.y / length }, view)
        }
    })
}

// The fitting on the main where each feed leaves it: a short collar round the main.
export function fittings(view: BoardView): PipeRun[] {
    return feedLines().map(({ index, middle, out }) => {
        const centre = at(middle, out, MAIN_OFFSET)
        const along = { x: -out.y, y: out.x }
        const half = PIPE.fitting / 2
        return {
            key: `fitting-${index}`,
            d: screenPath([at(centre, along, -half), at(centre, along, half)], MAIN_HEIGHT, view),
            radius: PIPE.main * 1.18,
            near: facesViewer(out, view)
        }
    })
}

// A feed to each slot on the edge, a pipe like the main: a level stub from the main's upper side
// to the gate's back, its mouth set into the gate's notch; with whether it lies on the viewer's
// side, and the gate's line.
export type FeedRun = PipeRun & { line: number }

export function feedRuns(view: BoardView): FeedRun[] {
    // Resting in the notch: its underside on the notch's floor.
    const high = WALL.height - NOTCH.depth + PIPE.feed
    const back = WALL.width / 2
    return feedLines().map(({ index, middle, out }) => {
        const spots: [number, number][] = [
            [MAIN_OFFSET, high],
            [back - PIPE.feed * 0.4, high]
        ]
        const d = spots
            .map(([by, height], step) => {
                const { x, y } = view.project(at(middle, out, by), height)
                return `${step === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`
            })
            .join(' ')
        return {
            key: `feed-${index}`,
            d,
            radius: PIPE.feed,
            near: facesViewer(out, view),
            line: index
        }
    })
}
