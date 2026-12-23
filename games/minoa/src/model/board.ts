import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, Hydratable } from '@tabletop/common'
import {
    EDGE_LINES,
    INNER_LINES,
    LINE_COUNT,
    LINES,
    TRIANGLE_COUNT,
    TRIANGLES
} from './geometry.js'
import { Stick, StickColor } from './sticks.js'

// The sticks on the board in the order they were placed; a stick's id is its place in the list.
// Vacant lines are not stored: the board's lines are LINES.
export type MinoaBoard = Type.Static<typeof MinoaBoard>
export const MinoaBoard = Type.Object({
    sticks: Type.Array(Stick, { maxItems: LINE_COUNT })
})

const MinoaBoardValidator = Compile(MinoaBoard)

// A set of triangles joined across lines with no black stick on them, with the edge lines that
// bound it. Its owner is the colour on every one of those edge lines, once they all hold the same
// colour; until then it belongs to no one.
export type Region = {
    triangles: number[]
    edgeLines: number[]
    owner?: StickColor
}

type Derived = {
    stickOnLine: Int16Array
    regions: Region[]
    regionOf: Int16Array
    blackLines?: number[]
}

const NONE = -1

// Worked out from the sticks once per board and dropped on every change.
const derivedCache = new WeakMap<HydratedMinoaBoard, Derived>()

export class HydratedMinoaBoard extends Hydratable<typeof MinoaBoard> implements MinoaBoard {
    declare sticks: Stick[]

    constructor(data: MinoaBoard) {
        super(data, MinoaBoardValidator)
    }

    private derived(): Derived {
        const known = derivedCache.get(this)
        if (known !== undefined) return known
        const stickOnLine = new Int16Array(LINE_COUNT).fill(NONE)
        for (const stick of this.sticks) {
            if (stickOnLine[stick.line] !== NONE) {
                throw Error(`Two sticks lie on line ${stick.line}`)
            }
            stickOnLine[stick.line] = stick.id
        }
        const blocked = (line: number) =>
            stickOnLine[line] !== NONE && this.sticks[stickOnLine[line]].color === StickColor.Black
        const regionOf = new Int16Array(TRIANGLE_COUNT).fill(NONE)
        const regions: Region[] = []
        for (const start of TRIANGLES) {
            if (regionOf[start.index] !== NONE) continue
            const triangles = spread(start.index, blocked, regionOf, regions.length)
            const edgeLines = triangles
                .flatMap((triangle) => TRIANGLES[triangle].lines)
                .filter((line) => LINES[line].edge)
                .sort((a, b) => a - b)
            regions.push({
                triangles,
                edgeLines,
                owner: ownerOf(edgeLines, (line) => this.colorOn(line, stickOnLine))
            })
        }
        const derived = { stickOnLine, regions, regionOf }
        derivedCache.set(this, derived)
        return derived
    }

    private colorOn(line: number, stickOnLine: Int16Array): StickColor | undefined {
        const id = stickOnLine[line]
        return id === NONE ? undefined : this.sticks[id].color
    }

    private changed() {
        derivedCache.delete(this)
    }

    stickOn(line: number): Stick | undefined {
        const id = this.derived().stickOnLine[line]
        return id === NONE ? undefined : this.sticks[id]
    }

    isVacant(line: number): boolean {
        return this.derived().stickOnLine[line] === NONE
    }

    countOf(color: StickColor): number {
        return this.sticks.filter((stick) => stick.color === color).length
    }

    vacantEdgeLines(): number[] {
        return EDGE_LINES.filter((line) => this.isVacant(line))
    }

    regions(): readonly Region[] {
        return this.derived().regions
    }

    regionOfTriangle(triangle: number): Region {
        const derived = this.derived()
        return derived.regions[derived.regionOf[triangle]]
    }

    // Every region has an owner: the end of the game.
    allAssigned(): boolean {
        return this.regions().every((region) => region.owner !== undefined)
    }

    // The triangles in regions a colour owns.
    scoreOf(color: StickColor): number {
        return this.regions()
            .filter((region) => region.owner === color)
            .reduce((total, region) => total + region.triangles.length, 0)
    }

    // The inner lines a black stick may go on: vacant, and not closing off a region that would
    // touch no edge line. A line only closes off a region when it is the last link between its
    // two sides (a bridge in the graph of triangles), so one depth-first search finds them all.
    blackLines(): readonly number[] {
        const derived = this.derived()
        derived.blackLines ??= this.findBlackLines()
        return derived.blackLines
    }

    hasBlackLine(): boolean {
        return this.blackLines().length > 0
    }

    private findBlackLines(): number[] {
        const { stickOnLine } = this.derived()
        const open = (line: number) =>
            stickOnLine[line] === NONE || this.sticks[stickOnLine[line]].color !== StickColor.Black
        const order = new Int16Array(TRIANGLE_COUNT).fill(NONE)
        const low = new Int16Array(TRIANGLE_COUNT)
        // Edge lines among the triangles the search reached from each triangle onwards.
        const edgesBelow = new Int16Array(TRIANGLE_COUNT)
        // Each bridge, with the triangle on its far side from the search's root.
        const bridges: { line: number; below: number }[] = []
        let visited = 0
        const visit = (triangle: number, via: number) => {
            order[triangle] = low[triangle] = visited++
            edgesBelow[triangle] = TRIANGLES[triangle].lines.filter((l) => LINES[l].edge).length
            for (const line of TRIANGLES[triangle].lines) {
                if (line === via || LINES[line].edge || !open(line)) continue
                const next = LINES[line].triangles.find((other) => other !== triangle)
                assertExists(next, 'An inner line lies between two triangles')
                if (order[next] === NONE) {
                    visit(next, line)
                    low[triangle] = Math.min(low[triangle], low[next])
                    edgesBelow[triangle] += edgesBelow[next]
                    if (low[next] > order[triangle]) bridges.push({ line, below: next })
                } else {
                    low[triangle] = Math.min(low[triangle], order[next])
                }
            }
        }
        const closing = new Set<number>()
        for (const region of this.regions()) {
            const root = region.triangles[0]
            visit(root, NONE)
            for (const { line, below } of bridges.splice(0)) {
                const beyond = edgesBelow[below]
                if (beyond === 0 || beyond === edgesBelow[root]) closing.add(line)
            }
        }
        return INNER_LINES.filter((line) => stickOnLine[line] === NONE && !closing.has(line))
    }

    place(color: StickColor, line: number): Stick {
        if (!this.isVacant(line)) throw Error(`Line ${line} already holds a stick`)
        const stick = { id: this.sticks.length, color, line }
        this.sticks.push(stick)
        this.changed()
        return stick
    }
}

// The triangles reachable from `start` across lines that are not blocked, each marked in `seen`
// with `mark`.
function spread(
    start: number,
    blocked: (line: number) => boolean,
    seen: Int16Array,
    mark: number
): number[] {
    const found = [start]
    seen[start] = mark
    for (let next = 0; next < found.length; next++) {
        for (const line of TRIANGLES[found[next]].lines) {
            if (blocked(line)) continue
            for (const triangle of LINES[line].triangles) {
                if (seen[triangle] !== NONE) continue
                seen[triangle] = mark
                found.push(triangle)
            }
        }
    }
    return found.sort((x, y) => x - y)
}

function ownerOf(
    edgeLines: number[],
    colorOn: (line: number) => StickColor | undefined
): StickColor | undefined {
    const colors = new Set(edgeLines.map(colorOn))
    if (colors.size !== 1) return undefined
    const [color] = colors
    return color
}
