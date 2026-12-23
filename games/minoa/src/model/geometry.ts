import {
    addAxial,
    ClockwisePointyHexDirections,
    coordinatesToNumber,
    distanceAxial,
    HexOrientation,
    hexSpiralPattern,
    PointyNeighborOffsets,
    type AxialCoordinates
} from '@tabletop/common'

// The board: a hexagon of posts, five to a side (radius 4), 61 in all, joined by lines into 96
// triangles. Rows of posts run across the board, so a post's neighbours lie E, SE, SW, W, NW, NE.
export const BOARD_RADIUS = 4

// Clockwise from east: E, SE, SW, W, NW, NE.
export const DIRECTIONS: readonly AxialCoordinates[] = ClockwisePointyHexDirections.map(
    (direction) => PointyNeighborOffsets[direction]
)

export const CENTRE: AxialCoordinates = { q: 0, r: 0 }

// Only whole coordinates name a post; a fraction or a far-off value is no post at all.
export function isPost(coords: AxialCoordinates): boolean {
    return (
        Number.isInteger(coords.q) &&
        Number.isInteger(coords.r) &&
        distanceAxial(coords, CENTRE) <= BOARD_RADIUS
    )
}

export function isRimPost(coords: AxialCoordinates): boolean {
    return isPost(coords) && distanceAxial(coords, CENTRE) === BOARD_RADIUS
}

export const POSTS: readonly AxialCoordinates[] = Array.from(
    hexSpiralPattern({ radius: BOARD_RADIUS, orientation: HexOrientation.Pointy })()
)

export const POST_COUNT = POSTS.length

const POST_INDEX = new Map(POSTS.map((coords, index) => [coordinatesToNumber(coords), index]))

export function postIndex(coords: AxialCoordinates): number | undefined {
    return isPost(coords) ? POST_INDEX.get(coordinatesToNumber(coords)) : undefined
}

// A line joins two neighbouring posts. Each is listed once, from the post it leaves eastward,
// south-eastward or south-westward (the first three DIRECTIONS).
export type Line = {
    readonly index: number
    readonly from: number
    readonly to: number
    // Both ends on the rim: the board's outer bound, where only coloured sticks go.
    readonly edge: boolean
    // The one or two triangles on either side.
    readonly triangles: readonly number[]
}

export type Triangle = {
    readonly index: number
    readonly posts: readonly [number, number, number]
    readonly lines: readonly [number, number, number]
}

function buildLines(): { from: number; to: number; edge: boolean }[] {
    const lines: { from: number; to: number; edge: boolean }[] = []
    POSTS.forEach((coords, from) => {
        for (const direction of DIRECTIONS.slice(0, 3)) {
            const end = addAxial(coords, direction)
            const to = postIndex(end)
            if (to === undefined) continue
            lines.push({ from, to, edge: isRimPost(coords) && isRimPost(end) })
        }
    })
    return lines
}

const RAW_LINES = buildLines()

function pairKey(a: number, b: number): number {
    return Math.min(a, b) * POST_COUNT + Math.max(a, b)
}

const LINE_BY_PAIR = new Map(RAW_LINES.map((line, index) => [pairKey(line.from, line.to), index]))

// The line joining two posts, by post index, if they are neighbours.
export function lineBetween(a: number, b: number): number | undefined {
    return LINE_BY_PAIR.get(pairKey(a, b))
}

// Every triangle: a post with its east and south-east neighbours (pointing down), or with its
// south-east and south-west neighbours (pointing up), whichever lie on the board.
function buildTriangles(): Triangle[] {
    const triangles: Triangle[] = []
    POSTS.forEach((coords, post) => {
        for (const [first, second] of [
            [0, 1],
            [1, 2]
        ]) {
            const a = postIndex(addAxial(coords, DIRECTIONS[first]))
            const b = postIndex(addAxial(coords, DIRECTIONS[second]))
            if (a === undefined || b === undefined) continue
            const lines = [lineBetween(post, a), lineBetween(post, b), lineBetween(a, b)]
            const [x, y, z] = lines
            if (x === undefined || y === undefined || z === undefined) {
                throw Error('A triangle is three lines')
            }
            triangles.push({ index: triangles.length, posts: [post, a, b], lines: [x, y, z] })
        }
    })
    return triangles
}

export const TRIANGLES: readonly Triangle[] = buildTriangles()

// A line's index is its id in stored games: sticks and Actions name their line by it. The
// order is pinned in geometry.spec.ts, so a change to how the posts are walked cannot move a
// stored stick onto another line.
export const LINES: readonly Line[] = RAW_LINES.map((line, index) => ({
    index,
    ...line,
    triangles: TRIANGLES.filter((triangle) => triangle.lines.includes(index)).map(
        (triangle) => triangle.index
    )
}))

export const LINE_COUNT = LINES.length
export const TRIANGLE_COUNT = TRIANGLES.length
export const EDGE_LINES: readonly number[] = LINES.filter((line) => line.edge).map(
    (line) => line.index
)
export const INNER_LINES: readonly number[] = LINES.filter((line) => !line.edge).map(
    (line) => line.index
)

// The line two posts given by coordinates span, or undefined unless both are posts and neighbours.
export function lineAt(a: AxialCoordinates, b: AxialCoordinates): number | undefined {
    const from = postIndex(a)
    const to = postIndex(b)
    if (from === undefined || to === undefined) return undefined
    return lineBetween(from, to)
}

export function lineEnds(line: number): [AxialCoordinates, AxialCoordinates] {
    const { from, to } = LINES[line]
    return [POSTS[from], POSTS[to]]
}
