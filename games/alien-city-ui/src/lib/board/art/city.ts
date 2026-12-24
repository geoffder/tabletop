// The city's ground: glazed ceramic tiles tinted by their guild, each four raised lots with fine
// paving joints, the guild's emblem inlaid in enamel on one lot; the dark metal frame round them,
// the plinth's face and its shadow on the table. Lit by the same sun as the pieces.
// Only the /looks page runs this; rerun `pnpm run render-looks` after changing it.
import { Guild, COLUMNS, ROWS } from '@tabletop/alien-city'
import type { Point } from '@tabletop/common'
import {
    BOARD_DEPTH,
    CELL,
    FRAME_RISE,
    RIM_WIDTH,
    SHADOW_ROOM,
    type BoardView,
    type Box,
    type Vec3
} from '../view.js'
import { LIGHT } from './light.js'
import {
    clamp,
    fractal2,
    linear,
    mix,
    noise2,
    rasterOf,
    smoothstep,
    type Raster,
    type Rgb
} from './noise.js'
import { renderSurface, type Surface } from './heightfield.js'

export const GROUND: Record<Guild, { glaze: Rgb; deep: Rgb }> = {
    [Guild.Red]: { glaze: linear('#e3a18e'), deep: linear('#c27a67') },
    [Guild.Blue]: { glaze: linear('#9ebde0'), deep: linear('#7697bd') },
    [Guild.Green]: { glaze: linear('#a6d4a2'), deep: linear('#7fae7c') },
    [Guild.Black]: { glaze: linear('#aeadab'), deep: linear('#87868a') }
}

export const EMBLEM: Record<Guild, Rgb> = {
    [Guild.Red]: linear('#d4231c'),
    [Guild.Blue]: linear('#2443c8'),
    [Guild.Green]: linear('#179a3c'),
    [Guild.Black]: linear('#1b1a1f')
}

const SUNLIGHT: Rgb = [1.0, 0.97, 0.9]
const SKY: Rgb = [0.34, 0.37, 0.43]
const METAL = linear('#3a3f4a')
const METAL_EDGE = linear('#6b7280')

const mottle = fractal2(noise2(5), 4)
const speck = fractal2(noise2(29), 2)

// How high the glaze stands at a point of the table: each tile a plate whose edges round down to
// a deep seam against the next tile, its four lots parted by a fine groove, a plot ring engraved
// round each lot's middle.
const TILE_BEVEL = 0.075
const TILE_DROP = 0.05
const LOT_GROOVE = 0.022
const LOT_DEPTH = 0.014
const RING_RADIUS = 0.17
const RING_WIDTH = 0.014
const RING_DEPTH = 0.007

const wrap = (value: number, period: number) => ((value % period) + period) % period

export function groundHeight(x: number, y: number): number {
    const u = wrap(x, 2)
    const v = wrap(y, 2)
    const toTileEdge = Math.min(u, v, 2 - u, 2 - v)
    const bevel = -TILE_DROP * (1 - smoothstep(0, TILE_BEVEL, toTileEdge)) ** 2
    const toLotEdge = Math.min(Math.abs(u - 1), Math.abs(v - 1))
    const groove = -LOT_DEPTH * (1 - smoothstep(0, LOT_GROOVE, toLotEdge))
    const ring = Math.abs(Math.hypot(wrap(x, 1) - 0.5, wrap(y, 1) - 0.5) - RING_RADIUS)
    const plot = -RING_DEPTH * (1 - smoothstep(0, RING_WIDTH, ring))
    return Math.min(bevel, groove) + plot
}

export function sunlight(normal: Vec3, shadow = 1): Rgb {
    const diffuse = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2])
    const sky = 0.55 + 0.45 * normal[2]
    return [
        SUNLIGHT[0] * diffuse * shadow + SKY[0] * sky,
        SUNLIGHT[1] * diffuse * shadow + SKY[1] * sky,
        SUNLIGHT[2] * diffuse * shadow + SKY[2] * sky
    ]
}

// The glaze's own colour at a point of the table, mottled and flecked, darker down a bevel.
export function glazeAt(guild: Guild, x: number, y: number, depth: number): Rgb {
    const { glaze, deep } = GROUND[guild]
    const m = mottle(x * 7.3, y * 7.3)
    const flecks = smoothstep(0.66, 0.72, speck(x * 31, y * 31)) * 0.18
    return mix(glaze, deep, clamp(0.12 + (m - 0.5) * 0.22 + depth * 9 + flecks))
}

// A glossy glaze's sheen towards the viewer.
function sheen(view: BoardView, normal: Vec3): number {
    const h = [
        LIGHT[0] + view.toViewer[0],
        LIGHT[1] + view.toViewer[1],
        LIGHT[2] + view.toViewer[2]
    ]
    const length = Math.hypot(h[0], h[1], h[2])
    const nh = (normal[0] * h[0] + normal[1] * h[1] + normal[2] * h[2]) / length
    return Math.max(0, nh) ** 60 * 0.18
}

export function lightGlaze(view: BoardView, color: Rgb, normal: Vec3, shadow = 1): Rgb {
    const light = sunlight(normal, shadow)
    const shine = sheen(view, normal) * shadow
    return [color[0] * light[0] + shine, color[1] * light[1] + shine, color[2] * light[2] + shine]
}

// One tile of a guild, the one whose lots are A1, B1, A2 and B2; every tile looks the same from
// above, wherever it lies.
function tileSurface(view: BoardView, guild: Guild): Surface {
    return {
        top: 0.01,
        height: groundHeight,
        shade: ([x, y, z], normal) => [lightGlaze(view, glazeAt(guild, x, y, -z), normal), 1]
    }
}

export function tileRaster(view: BoardView, guild: Guild, pixels: number): Raster {
    const corner = view.at(0, 2)
    const box: Box = {
        x: corner.x,
        y: corner.y,
        width: 2 * CELL,
        height: 2 * CELL * view.tilt
    }
    return renderSurface(view, tileSurface(view, guild), box, pixels)
}

// The emblems as distances in lots from their edge (negative inside), about the lot's middle,
// y up.
const EMBLEM_SIZE = 0.21

function segmentDistance(p: Point, a: Point, b: Point): number {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

function polygonDistance(p: Point, points: readonly Point[]): number {
    let inside = false
    let least = Infinity
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i]
        const b = points[j]
        least = Math.min(least, segmentDistance(p, a, b))
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
            inside = !inside
        }
    }
    return inside ? -least : least
}

const R = EMBLEM_SIZE
const BOLT: Point[] = [
    { x: 0.18 * R, y: 1.0 * R },
    { x: -0.62 * R, y: -0.08 * R },
    { x: -0.08 * R, y: -0.08 * R },
    { x: -0.3 * R, y: -1.0 * R },
    { x: 0.62 * R, y: 0.16 * R },
    { x: 0.06 * R, y: 0.16 * R }
]
const STAR: Point[] = Array.from({ length: 10 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 5
    const radius = index % 2 === 0 ? 1.02 * R : 0.42 * R
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius - 0.06 * R }
})
const TRIANGLE: Point[] = [
    { x: 0, y: 0.98 * R },
    { x: -0.92 * R, y: -0.66 * R },
    { x: 0.92 * R, y: -0.66 * R }
]

export function emblemDistance(guild: Guild, p: Point): number {
    switch (guild) {
        case Guild.Red:
            return polygonDistance(p, BOLT)
        case Guild.Blue:
            return Math.abs(Math.hypot(p.x, p.y) - 0.68 * R) - 0.24 * R
        case Guild.Green:
            return polygonDistance(p, STAR)
        case Guild.Black:
            return polygonDistance(p, TRIANGLE)
    }
}

// Enamel standing a little proud of the glaze, its edge rounded.
const ENAMEL_RISE = 0.012
const ENAMEL_ROUND = 0.018

function emblemSurface(view: BoardView, guild: Guild): Surface {
    return {
        top: ENAMEL_RISE + 0.002,
        height: (x, y) => {
            const d = emblemDistance(guild, { x, y })
            if (d > 0.004) return undefined
            const t = clamp(-d / ENAMEL_ROUND)
            return ENAMEL_RISE * Math.sqrt(1 - (1 - t) ** 2)
        },
        shade: ([x, y], normal) => {
            let color = EMBLEM[guild]
            // The builders' pyramid, a face in light and a face in shade.
            if (guild === Guild.Black && x > 0) color = mix(color, [0.12, 0.12, 0.15], 0.6)
            const lit = lightGlaze(view, color, normal)
            const d = emblemDistance(guild, { x, y })
            return [lit, clamp(-d / 0.004 + 0.5)]
        }
    }
}

export function emblemRaster(view: BoardView, guild: Guild, pixels: number): Raster {
    const reach = 1.2 * R
    const a = view.local([-reach, reach, 0])
    const b = view.local([reach, -reach, 0])
    const box: Box = {
        x: a.x,
        y: a.y - view.lift(ENAMEL_RISE),
        width: b.x - a.x,
        height: b.y - a.y + view.lift(ENAMEL_RISE)
    }
    const raster = renderSurface(view, shiftedToOrigin(emblemSurface(view, guild)), box, pixels)
    return { ...raster, anchorX: -box.x * pixels, anchorY: -box.y * pixels }
}

// A surface drawn about the table's origin rather than A1's lot: the local view puts the origin at
// the screen's, which the heightfield march reads as the city's near edge.
function shiftedToOrigin(surface: Surface): Surface {
    return {
        top: surface.top,
        height: (x, y) => surface.height(x, y - ROWS),
        shade: ([x, y, z], normal) => surface.shade([x, y - ROWS, z], normal)
    }
}

// The frame: a band of dark brushed metal round the tiles, a step proud of them, its inner edge
// chamfered down to the tiles.
const CHAMFER = 0.06

function frameHeight(x: number, y: number): number | undefined {
    const outside = Math.max(-x, x - COLUMNS, -y, y - ROWS)
    if (outside <= 0) return undefined
    if (outside > RIM_WIDTH) return undefined
    const fromOuter = RIM_WIDTH - outside
    const chamfer = smoothstep(0, CHAMFER, outside)
    const round = smoothstep(0, 0.03, fromOuter)
    return FRAME_RISE * chamfer * (0.6 + 0.4 * round)
}

const brushed = noise2(71)

function frameSurface(view: BoardView): Surface {
    return {
        top: FRAME_RISE + 0.002,
        height: frameHeight,
        shade: ([x, y, z], normal) => {
            const grain = brushed(x * 2, y * 160) * 0.1 + brushed(x * 160, y * 2) * 0.1
            const edge = smoothstep(0.7, 0.98, 1 - normal[2] + 0.6 * (1 - z / FRAME_RISE))
            const color = mix(METAL, METAL_EDGE, clamp(edge * 0.6 + grain))
            const light = sunlight(normal)
            const h = [
                LIGHT[0] + view.toViewer[0],
                LIGHT[1] + view.toViewer[1],
                LIGHT[2] + view.toViewer[2]
            ]
            const hl = Math.hypot(h[0], h[1], h[2])
            const nh = Math.max(0, (normal[0] * h[0] + normal[1] * h[1] + normal[2] * h[2]) / hl)
            const shine = nh ** 30 * 0.35 + nh ** 4 * 0.05
            return [
                [
                    color[0] * light[0] + shine,
                    color[1] * light[1] + shine,
                    color[2] * light[2] + shine
                ],
                1
            ]
        }
    }
}

export function frameRaster(view: BoardView, pixels: number): Raster {
    return renderSurface(view, frameSurface(view), view.frameBox, pixels)
}

// The plinth's face under the near rim, in shade.
export function faceRaster(view: BoardView, pixels: number): Raster {
    const width = Math.round(view.face.width * pixels)
    const height = Math.round(view.face.height * pixels)
    const grain = noise2(83)
    return rasterOf(width, height, 0, 0, (i, j) => {
        const v = j / height
        const lit = 0.55 - v * 0.25 + grain(i * 0.02, j * 0.6) * 0.05
        const top = 1 - smoothstep(0, 2, j)
        const color = mix(METAL, METAL_EDGE, top * 0.8)
        return [[color[0] * lit * 1.4, color[1] * lit * 1.4, color[2] * lit * 1.4], 1]
    })
}

// The board's shadow on the table, cast to the near right.
export function shadowRaster(view: BoardView, pixels: number): Raster {
    const room = SHADOW_ROOM
    const cols = COLUMNS + 2 * RIM_WIDTH + 2 * room
    const rows = ROWS + 2 * RIM_WIDTH + 2 * room
    const width = Math.round(cols * CELL * pixels)
    const height = Math.round(rows * CELL * view.tilt * pixels)
    const depth = BOARD_DEPTH + FRAME_RISE
    const dx = -(LIGHT[0] / LIGHT[2]) * depth
    const dy = -(LIGHT[1] / LIGHT[2]) * depth
    return rasterOf(width, height, 0, 0, (i, j) => {
        const x = i / pixels / CELL - room - RIM_WIDTH - dx
        const y = ROWS + RIM_WIDTH + room - j / pixels / CELL / view.tilt - dy
        const outside = Math.max(
            -RIM_WIDTH - x,
            x - COLUMNS - RIM_WIDTH,
            -RIM_WIDTH - y,
            y - ROWS - RIM_WIDTH
        )
        const softness = 0.55
        const a = 1 - smoothstep(-softness * 0.4, softness, outside)
        return [[0.004, 0.005, 0.01], a * 0.62]
    })
}
