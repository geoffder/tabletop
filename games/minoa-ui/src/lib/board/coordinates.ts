import { coordinatesToNumber, type AxialCoordinates, type Point } from '@tabletop/common'
import { BOARD_RADIUS, LINES, POSTS } from '@tabletop/minoa'
import { PIPE_ON_MAT, planeOf, SPACING, VIEWS, type BoardView } from './geometry.js'

// Posts are named as Abalone names its spaces: rows A (nearest) to I (farthest), each post
// numbered by its diagonal, 1 to 9 from the left. A stick is named by the posts at its ends.
export type BoardNotation = {
    post(coords: AxialCoordinates): string
    line(line: number): string
    labels: CoordinateLabel[]
}

export type CoordinateLabel = {
    key: string
    text: string
    at: Point
}

// From an outer post to its label, beyond the coloured pieces on the edge and the pipes.
const LABEL_REACH = SPACING * (PIPE_ON_MAT ? 0.8 : 1)

export function rowLetter(coords: AxialCoordinates): string {
    return String.fromCharCode(65 + BOARD_RADIUS - coords.r)
}

export function diagonalNumber(coords: AxialCoordinates): number {
    return coords.q + BOARD_RADIUS + 1
}

export function postName(coords: AxialCoordinates): string {
    return `${rowLetter(coords)}${diagonalNumber(coords)}`
}

export function lineName(line: number): string {
    const { from, to } = LINES[line]
    const names = [POSTS[from], POSTS[to]].toSorted((a, b) => b.r - a.r || a.q - b.q).map(postName)
    return names.join('–')
}

export function boardNotation(view: BoardView = VIEWS.tilted): BoardNotation {
    // Each row's letter beside its leftmost post, out along the row; each diagonal's number
    // below its nearest post, out along the diagonal. A turned board takes its labels round.
    const rows = [...new Set(POSTS.map((coords) => coords.r))]
    const letters = rows.map((r) => {
        const left = POSTS.filter((coords) => coords.r === r).reduce((a, b) => (b.q < a.q ? b : a))
        return labelAt(view, `row-${r}`, rowLetter(left), left, { x: -1, y: 0 })
    })
    const diagonals = [...new Set(POSTS.map((coords) => coords.q))]
    const numbers = diagonals.map((q) => {
        const near = POSTS.filter((coords) => coords.q === q).reduce((a, b) => (b.r > a.r ? b : a))
        // Down the diagonal: south-east on the plane.
        const along = { x: 0.5, y: Math.sqrt(3) / 2 }
        return labelAt(view, `diagonal-${q}`, String(diagonalNumber(near)), near, along)
    })
    const names = new Map(POSTS.map((coords) => [coordinatesToNumber(coords), postName(coords)]))
    return {
        post: (coords) => {
            const name = names.get(coordinatesToNumber(coords))
            if (name === undefined) throw Error(`No post ${coords.q},${coords.r}`)
            return name
        },
        line: lineName,
        labels: [...letters, ...numbers]
    }
}

function labelAt(
    view: BoardView,
    key: string,
    text: string,
    post: AxialCoordinates,
    way: { x: number; y: number }
): CoordinateLabel {
    const plane = planeOf(post)
    return {
        key,
        text,
        at: view.project({ x: plane.x + way.x * LABEL_REACH, y: plane.y + way.y * LABEL_REACH })
    }
}
