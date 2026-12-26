import { LINES } from '@tabletop/minoa'
import {
    BOARD_MARGIN,
    PIPE_ON_MAT,
    lineMiddle,
    MAIN_OFFSET,
    MAT_SIDE,
    NOTCH,
    offsetHexagon,
    outwardOf,
    PIPE,
    round,
    WALL,
    type BoardView,
    type PlanePoint
} from './geometry.js'

// The water's source round the board. A main lies on the table round the mat's foot, and
// from a fitting on it a feed runs across the mat's margin to each slot on the edge and into the
// notch of the gate there, so the water forced out through a gate's notch is seen to come from it.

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

// The main's middle lies its radius above what it lies on: the mat, or the table, the mat's
// thickness below it.
function mainHeight(view: BoardView): number {
    return PIPE_ON_MAT ? PIPE.main : PIPE.main - MAT_SIDE / view.rise
}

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
    const height = mainHeight(view)
    return corners.map((corner, index) => {
        const next = corners[(index + 1) % corners.length]
        const middle = { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 }
        const length = Math.hypot(middle.x, middle.y)
        return {
            key: `main-${index}`,
            d: screenPath([corner, next], height, view),
            radius: PIPE.main,
            near: facesViewer({ x: middle.x / length, y: middle.y / length }, view)
        }
    })
}

// The fitting on the main where each feed leaves it: a short collar round the main.
export function fittings(view: BoardView): PipeRun[] {
    const height = mainHeight(view)
    return feedLines().map(({ index, middle, out }) => {
        const centre = at(middle, out, MAIN_OFFSET)
        const along = { x: -out.y, y: out.x }
        const half = PIPE.fitting / 2
        return {
            key: `fitting-${index}`,
            d: screenPath([at(centre, along, -half), at(centre, along, half)], height, view),
            radius: PIPE.main * 1.18,
            near: facesViewer(out, view)
        }
    })
}

// A feed to each slot on the edge, a pipe like the main: up off the main's fitting onto the mat,
// then climbing across its margin to the gate's back, its mouth set into the gate's notch. Whether it lies on the viewer's side, and the gate's line.
export type FeedRun = PipeRun & { line: number }

export function feedRuns(view: BoardView): FeedRun[] {
    const low = mainHeight(view)
    // Resting in the notch: its underside on the notch's floor.
    const high = WALL.height - NOTCH.depth + PIPE.feed
    const back = WALL.width / 2
    return feedLines().map(({ index, middle, out }) => {
        // Lying close behind the gates, a level stub from the main's upper side.
        const spots: [number, number][] = PIPE_ON_MAT
            ? [
                  [MAIN_OFFSET, high],
                  [back - PIPE.feed * 0.4, high]
              ]
            : [
                  [MAIN_OFFSET, low],
                  [BOARD_MARGIN, PIPE.feed],
                  [back + PIPE.feed * 1.6, high],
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
