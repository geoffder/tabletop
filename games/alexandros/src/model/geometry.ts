import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'
import type { Emblem } from './cards.js'
import { MAP_LETTERS, MAP_ROWS, MAP_START } from './map.js'

// The map is a grid of triangles. Points and spaces are numbered by their place in it, two columns
// to the side of a triangle; a line by the point at its left (or upper) end and its direction.
const COLUMNS = 32
const DIRECTIONS = 3

export type PointId = Type.Static<typeof PointId>
export const PointId = Type.Integer({ minimum: 0, maximum: COLUMNS * COLUMNS - 1 })
export type SpaceId = Type.Static<typeof SpaceId>
export const SpaceId = Type.Integer({ minimum: 0, maximum: COLUMNS * COLUMNS - 1 })
export type LineId = Type.Static<typeof LineId>
export const LineId = Type.Integer({ minimum: 0, maximum: COLUMNS * COLUMNS * DIRECTIONS - 1 })

export type MapSpace = {
    id: SpaceId
    x: number
    y: number
    pointsUp: boolean
    emblem?: Emblem
    points: readonly [PointId, PointId, PointId]
    lines: readonly [LineId, LineId, LineId]
}

export type MapLine = { id: LineId; from: PointId; to: PointId; spaces: SpaceId[] }

export type MapPoint = {
    id: PointId
    x: number
    y: number
    ways: { to: PointId; line: LineId }[]
    spaces: SpaceId[]
}

function placeId(x: number, y: number): number {
    return y * COLUMNS + x
}

function lineBetween(a: PointId, b: PointId): { id: LineId; from: PointId; to: PointId } {
    const [from, to] = a < b ? [a, b] : [b, a]
    const step = to - from
    const direction = step === 2 ? 0 : step === COLUMNS + 1 ? 1 : 2
    return { id: from * DIRECTIONS + direction, from, to }
}

function buildMap() {
    const spaces = new Map<SpaceId, MapSpace>()
    const points = new Map<PointId, MapPoint>()
    const lines = new Map<LineId, MapLine>()

    const pointAt = (x: number, y: number): MapPoint => {
        const id = placeId(x, y)
        let point = points.get(id)
        if (point === undefined) {
            point = { id, x, y, ways: [], spaces: [] }
            points.set(id, point)
        }
        return point
    }
    const lineAlong = (a: MapPoint, b: MapPoint, spaceId: SpaceId): LineId => {
        const { id, from, to } = lineBetween(a.id, b.id)
        const line = lines.get(id)
        if (line === undefined) {
            lines.set(id, { id, from, to, spaces: [spaceId] })
            a.ways.push({ to: b.id, line: id })
            b.ways.push({ to: a.id, line: id })
        } else {
            line.spaces.push(spaceId)
        }
        return id
    }

    MAP_ROWS.forEach((row, y) => {
        ;[...row].forEach((letter, x) => {
            if (letter === ' ') return
            const id = placeId(x, y)
            const pointsUp = (x + y) % 2 === 0
            const [a, b, c] = pointsUp
                ? [pointAt(x + 1, y), pointAt(x + 2, y + 1), pointAt(x, y + 1)]
                : [pointAt(x, y), pointAt(x + 2, y), pointAt(x + 1, y + 1)]
            for (const point of [a, b, c]) point.spaces.push(id)
            const space: MapSpace = {
                id,
                x,
                y,
                pointsUp,
                points: [a.id, b.id, c.id],
                lines: [lineAlong(a, b, id), lineAlong(b, c, id), lineAlong(c, a, id)]
            }
            const emblem = MAP_LETTERS[letter]
            if (emblem !== undefined) space.emblem = emblem
            spaces.set(id, space)
        })
    })
    return { spaces, points, lines }
}

const MAP = buildMap()

export const SPACES: readonly MapSpace[] = [...MAP.spaces.values()]
export const POINTS: readonly MapPoint[] = [...MAP.points.values()]
export const LINES: readonly MapLine[] = [...MAP.lines.values()]
export const EMBLEM_SPACES: readonly MapSpace[] = SPACES.filter((space) => space.emblem)
export const START_POINT: PointId = placeId(MAP_START.x, MAP_START.y)

export function spaceOf(id: SpaceId): MapSpace {
    const space = MAP.spaces.get(id)
    assertExists(space, `Space ${id} is not on the map`)
    return space
}

export function pointOf(id: PointId): MapPoint {
    const point = MAP.points.get(id)
    assertExists(point, `Point ${id} is not on the map`)
    return point
}

export function lineOf(id: LineId): MapLine {
    const line = MAP.lines.get(id)
    assertExists(line, `Line ${id} is not on the map`)
    return line
}

export function isSpace(id: SpaceId): boolean {
    return MAP.spaces.has(id)
}

export function isPoint(id: PointId): boolean {
    return MAP.points.has(id)
}

export function emblemAt(id: SpaceId): Emblem | undefined {
    return MAP.spaces.get(id)?.emblem
}

// The line joining two neighbouring points of the map.
export function lineJoining(a: PointId, b: PointId): LineId | undefined {
    return MAP.points.get(a)?.ways.find((way) => way.to === b)?.line
}

const distancesByPoint = new Map<PointId, ReadonlyMap<PointId, number>>()

// How many lines lie between a point and every other, along the lines of the map.
export function distancesFrom(from: PointId): ReadonlyMap<PointId, number> {
    const known = distancesByPoint.get(from)
    if (known) return known
    const distances = new Map<PointId, number>([[from, 0]])
    const queue: PointId[] = [from]
    for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
        const next = (distances.get(at) ?? 0) + 1
        for (const way of pointOf(at).ways) {
            if (distances.has(way.to)) continue
            distances.set(way.to, next)
            queue.push(way.to)
        }
    }
    distancesByPoint.set(from, distances)
    return distances
}

export function distanceBetween(from: PointId, to: PointId): number {
    const distance = distancesFrom(from).get(to)
    assertExists(distance, `No way leads from ${from} to ${to}`)
    return distance
}
