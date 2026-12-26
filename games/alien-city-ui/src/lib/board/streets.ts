import { columnOf, COLUMNS, lotAt, rowOf, ROWS, type Lot } from '@tabletop/alien-city'
import type { Point } from '@tabletop/common'
import { CELL, round } from './view.js'
import { FILL_LONE, LONE_WIDEN, PLAZA_WIDEN } from './prototype.js'

// The streets as the board's plan draws them, in board units with rows counted down from the
// far edge, for a group the view's tilt squashes. The lots it is given are the roads, every empty
// lot or only the locked ones. Each layer of a road is one filled shape, so a translucent layer
// is no darker where roads cross: a band along each straight run, a disc on each lot's middle so
// the ends and a lone lot are round, and the kerb rounded into every corner where two roads meet.
// A lane dash crosses each joint between two street lots, clear of the junctions at their
// middles. An icon lot among them widens into a round plaza round its emblem's medallion.

// Half the width of each layer of a road, from the widest: its shadow on the tiles, the kerb,
// the surface and the lighter crown down its middle.
export const ROAD_LAYERS = [
    { kind: 'shadow', half: 7 },
    { kind: 'kerb', half: 6.25 },
    { kind: 'surface', half: 5.25 },
    { kind: 'crown', half: 2 }
] as const

export type RoadKind = (typeof ROAD_LAYERS)[number]['kind']

// Where two roads meet, the surface's edge bends round a circle this far beyond it; the wider
// layers bend round the same centre, so the kerb keeps its width through the turn. The crown
// keeps its sharp crossing.
const FILLET = 3.5
const FILLET_CENTRE = ROAD_LAYERS[2].half + FILLET
const FILLET_STEPS = 6

const DASH_FROM = 0.3
const DASH_TO = 0.7

// A corner between two roads meeting at a lot's middle: the quadrant they enclose.
type Corner = { at: Point; sx: 1 | -1; sy: 1 | -1 }

export type StreetPlan = {
    // Each layer's shape, every part of it wound clockwise so overlaps fill once.
    areas: Record<RoadKind, string>
    dashes: string
    // The icon lots among the streets, each widened into a plaza for its emblem's medallion.
    plazas: Lot[]
}

function middle(column: number, row: number): Point {
    return { x: (column + 0.5) * CELL, y: (ROWS - row - 0.5) * CELL }
}

function segment(a: Point, b: Point): string {
    return `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`
}

// A closed outline, turned clockwise on screen if it was drawn the other way.
function polygon(points: Point[]): string {
    let twice = 0
    points.forEach((p, index) => {
        const q = points[(index + 1) % points.length]
        twice += p.x * q.y - q.x * p.y
    })
    const ordered = twice < 0 ? points.toReversed() : points
    return `M${ordered.map((p) => `${round(p.x)} ${round(p.y)}`).join('L')}Z`
}

// A disc as two clockwise arcs.
function disc(at: Point, radius: number): string {
    const r = round(radius)
    return (
        `M${round(at.x + radius)} ${round(at.y)}` +
        `A${r} ${r} 0 1 1 ${round(at.x - radius)} ${round(at.y)}` +
        `A${r} ${r} 0 1 1 ${round(at.x + radius)} ${round(at.y)}Z`
    )
}

// A straight run's band, from one end's middle to the other's.
function band(a: Point, b: Point, half: number): string {
    const across = a.x === b.x ? { x: half, y: 0 } : { x: 0, y: half }
    return polygon([
        { x: a.x - across.x, y: a.y - across.y },
        { x: b.x - across.x, y: b.y - across.y },
        { x: b.x + across.x, y: b.y + across.y },
        { x: a.x + across.x, y: a.y + across.y }
    ])
}

// The fillet in one corner for a layer `half` wide: from the two edges' crossing, along one edge
// to where the bend starts, round it and back along the other edge.
function fillet({ at, sx, sy }: Corner, half: number): string {
    const radius = FILLET_CENTRE - half
    if (radius <= 0) return ''
    const point = (x: number, y: number) => ({ x: at.x + sx * x, y: at.y + sy * y })
    const bend = Array.from({ length: FILLET_STEPS + 1 }, (_, step) => {
        const angle = (Math.PI / 2) * (step / FILLET_STEPS)
        return point(
            FILLET_CENTRE - radius * Math.cos(angle),
            FILLET_CENTRE - radius * Math.sin(angle)
        )
    })
    return polygon([point(half, half), ...bend])
}

// The streets through the lots `isStreet` takes, usually every empty lot.
export function streetPlan(isStreet: (lot: Lot) => boolean, icons: Iterable<Lot> = []): StreetPlan {
    const street = (column: number, row: number) => {
        const lot = lotAt(column, row)
        return lot !== undefined && isStreet(lot)
    }
    const runs: [Point, Point][] = []
    const stops: Point[] = []
    const dashes: string[] = []
    const corners: Corner[] = []
    const lone: Point[] = []
    const walk = (
        length: number,
        count: number,
        at: (along: number, across: number) => [number, number]
    ) => {
        for (let across = 0; across < count; across += 1) {
            let start: number | undefined
            for (let along = 0; along <= length; along += 1) {
                const open = along < length && street(...at(along, across))
                if (open && start === undefined) start = along
                if (!open && start !== undefined) {
                    if (along - 1 > start) {
                        runs.push([middle(...at(start, across)), middle(...at(along - 1, across))])
                    }
                    start = undefined
                }
                if (open && along + 1 < length && street(...at(along + 1, across))) {
                    const a = middle(...at(along, across))
                    const b = middle(...at(along + 1, across))
                    const point = (t: number) => ({
                        x: a.x + (b.x - a.x) * t,
                        y: a.y + (b.y - a.y) * t
                    })
                    dashes.push(segment(point(DASH_FROM), point(DASH_TO)))
                }
            }
        }
    }
    walk(COLUMNS, ROWS, (column, row) => [column, row])
    walk(ROWS, COLUMNS, (row, column) => [column, row])
    for (let row = 0; row < ROWS; row += 1) {
        for (let column = 0; column < COLUMNS; column += 1) {
            if (!street(column, row)) continue
            const at = middle(column, row)
            stops.push(at)
            const east = street(column + 1, row)
            const west = street(column - 1, row)
            const north = street(column, row + 1)
            const south = street(column, row - 1)
            // Rows count up the board, so north is up the screen: -y in the plan.
            if (east && north) corners.push({ at, sx: 1, sy: -1 })
            if (north && west) corners.push({ at, sx: -1, sy: -1 })
            if (west && south) corners.push({ at, sx: -1, sy: 1 })
            if (south && east) corners.push({ at, sx: 1, sy: 1 })
            if (FILL_LONE && !east && !west && !north && !south) lone.push(at)
        }
    }
    const plazaLots = [...icons].filter((lot) => isStreet(lot))
    const plazas = plazaLots.map((lot) => middle(columnOf(lot), rowOf(lot)))
    const lonely = lone.filter((at) => !plazas.some((p) => p.x === at.x && p.y === at.y))
    const area = (half: number, rounded: boolean) =>
        [
            ...runs.map(([a, b]) => band(a, b, half)),
            ...stops.map((at) => disc(at, half)),
            ...(rounded ? corners.map((corner) => fillet(corner, half)) : []),
            ...(rounded ? plazas.map((at) => disc(at, half + PLAZA_WIDEN)) : []),
            ...(rounded ? lonely.map((at) => disc(at, half + LONE_WIDEN)) : [])
        ].join('')
    const [shadow, kerb, surface, crown] = ROAD_LAYERS
    return {
        areas: {
            shadow: area(shadow.half, true),
            kerb: area(kerb.half, true),
            surface: area(surface.half, true),
            crown: area(crown.half, false)
        },
        dashes: dashes.join(''),
        plazas: plazaLots
    }
}
