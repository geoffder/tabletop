// The city's ground: glazed ceramic tiles tinted by their guild, each four raised lots with fine
// paving joints, the guild's emblem inlaid in enamel on one lot; the dark glazed frame round them,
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
    periodicNoise2,
    rasterOf,
    scale,
    smoothstep,
    type Raster,
    type Rgb
} from './noise.js'
import { renderSurface, type Surface } from './heightfield.js'
import { polygonDistance, suitDistance, type Suit } from './suits.js'
import { TABLE_SIZE, type Emblems } from '../looks.js'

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
const FRAME_GLAZE = linear('#1f2533')
const FRAME_GLAZE_EDGE = linear('#56607a')
const GROUT = linear('#2c2f36')

const mottle = fractal2(noise2(5), 4)
const speck = fractal2(noise2(29), 2)

// How high the glaze stands at a point of the table: each tile a plate whose corners are rounded
// and whose edges round down to a deep seam against the next tile, its four lots parted by
// narrow steep-walled joints deep enough to fill with grout. Round each lot's middle stands a
// raised ring, and within it the glaze sinks into a shallow well.
const TILE_BEVEL = 0.075
const TILE_DROP = 0.05
const TILE_CORNER = 0.1
const JOINT = 0.03
const JOINT_DEPTH = 0.034
const RING_WIDTH = 0.03
const RING_RISE = 0.012
const RING_RADIUS = 0.34 - RING_WIDTH / 2
const WELL_DEPTH = 0.008
const WELL_WALL = 0.05

const wrap = (value: number, period: number) => ((value % period) + period) % period

function fromLotMiddle(x: number, y: number): number {
    return Math.hypot(wrap(x, 1) - 0.5, wrap(y, 1) - 0.5)
}

export function groundHeight(x: number, y: number): number {
    const u = wrap(x, 2)
    const v = wrap(y, 2)
    const du = Math.min(u, 2 - u)
    const dv = Math.min(v, 2 - v)
    const toTileEdge =
        du < TILE_CORNER && dv < TILE_CORNER
            ? TILE_CORNER - Math.hypot(TILE_CORNER - du, TILE_CORNER - dv)
            : Math.min(du, dv)
    const bevel = -TILE_DROP * (1 - smoothstep(0, TILE_BEVEL, toTileEdge)) ** 2
    const toLotEdge = Math.min(Math.abs(u - 1), Math.abs(v - 1))
    const joint = -JOINT_DEPTH * (1 - smoothstep(JOINT * 0.6, JOINT, toLotEdge))
    const r = fromLotMiddle(x, y)
    const ring = RING_RISE * Math.sqrt(Math.max(0, 1 - ((r - RING_RADIUS) / (RING_WIDTH / 2)) ** 2))
    const inner = RING_RADIUS - RING_WIDTH / 2
    const well = -WELL_DEPTH * (1 - smoothstep(inner - WELL_WALL, inner, r))
    return Math.min(bevel, joint) + Math.max(ring, well)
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

// The glaze's own colour at a point of the table, mottled and flecked, darker down a bevel and
// down into the dark grout between tiles. It pools deep in each lot's well, deepest against the
// ring's foot, and thins pale over the ring's crest.
const WELL_POOL = 0.3
const RING_FOOT_POOL = 0.3
const RING_THIN = 0.45

export function glazeAt(guild: Guild, x: number, y: number, depth: number): Rgb {
    const { glaze, deep } = GROUND[guild]
    const m = mottle(x * 7.3, y * 7.3)
    const flecks = smoothstep(0.66, 0.72, speck(x * 31, y * 31)) * 0.18
    const sunk = Math.max(0, depth)
    let color = mix(glaze, deep, clamp(0.12 + (m - 0.5) * 0.22 + sunk * 9 + flecks))
    const r = fromLotMiddle(x, y)
    const inside = RING_RADIUS - RING_WIDTH / 2 - r
    const foot = inside > 0 ? (1 - smoothstep(0, 0.045, inside)) ** 2 : 0
    const crest = clamp(1 - Math.abs(r - RING_RADIUS) / (RING_WIDTH / 2)) ** 2
    color = mix(color, deep, foot * RING_FOOT_POOL)
    color = mix(color, deep, smoothstep(-0.004, 0.004, inside) * WELL_POOL)
    color = mix(color, [0.92, 0.9, 0.86], crest * RING_THIN)
    return mix(color, GROUT, smoothstep(0.012, 0.028, sunk))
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
    return Math.max(0, nh) ** 60 * 0.4 + Math.max(0, nh) ** 12 * 0.03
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
// y up: the piecepack suits, or the Looney Labs edition's bolt, ring, star and pyramid.
const EMBLEM_REACH: Record<Emblems, number> = { suits: 0.25, looney: 0.23 }

const BOLT: Point[] = [
    { x: 0.18, y: 1.0 },
    { x: -0.62, y: -0.08 },
    { x: -0.08, y: -0.08 },
    { x: -0.3, y: -1.0 },
    { x: 0.62, y: 0.16 },
    { x: 0.06, y: 0.16 }
]
const STAR: Point[] = Array.from({ length: 10 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 5
    const radius = index % 2 === 0 ? 1.02 : 0.42
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius - 0.06 }
})
const TRIANGLE: Point[] = [
    { x: 0, y: 0.98 },
    { x: -0.92, y: -0.66 },
    { x: 0.92, y: -0.66 }
]

const SUITS: Record<Guild, Suit> = {
    [Guild.Red]: 'sun',
    [Guild.Blue]: 'fleur',
    [Guild.Green]: 'crown',
    [Guild.Black]: 'moon'
}

// How much larger each Looney Labs emblem is drawn than its outline, how much wider and how much
// bolder, so each comes about as near its ring as the suits do and the slender bolt and star carry
// as much weight; the ring stops short, so as not to read as a second ring.
const LOONEY_SCALE: Record<Guild, { scale: number; wide: number; bold: number }> = {
    [Guild.Red]: { scale: 1.17, wide: 1.25, bold: 0.04 },
    [Guild.Blue]: { scale: 1.33, wide: 1, bold: 0 },
    [Guild.Green]: { scale: 1.15, wide: 1, bold: 0.05 },
    [Guild.Black]: { scale: 1.13, wide: 1, bold: 0 }
}

function looneyDistance(guild: Guild, p: Point): number {
    const { scale, wide, bold } = LOONEY_SCALE[guild]
    const outline = looneyOutline(guild, { x: p.x / scale / wide, y: p.y / scale })
    return (outline - bold) * scale
}

function looneyOutline(guild: Guild, p: Point): number {
    switch (guild) {
        case Guild.Red:
            return polygonDistance(p, BOLT)
        case Guild.Blue:
            return Math.abs(Math.hypot(p.x, p.y) - 0.68) - 0.24
        case Guild.Green:
            return polygonDistance(p, STAR)
        case Guild.Black:
            return polygonDistance(p, TRIANGLE)
    }
}

export function emblemDistance(
    emblems: Emblems,
    guild: Guild,
    p: Point,
    reach = EMBLEM_REACH[emblems]
): number {
    const unit = { x: p.x / reach, y: p.y / reach }
    const d = emblems === 'suits' ? suitDistance(SUITS[guild], unit) : looneyDistance(guild, unit)
    return d * reach
}

// The builders' pyramid, a face in light and a face in shade.
function enamelAt(emblems: Emblems, guild: Guild, x: number): Rgb {
    if (emblems === 'looney' && guild === Guild.Black && x > 0) {
        return mix(EMBLEM[guild], [0.12, 0.12, 0.15], 0.6)
    }
    return EMBLEM[guild]
}

const STEEL_DARK = linear('#3e444e')

// Once a locked street paves an icon lot over, its emblem shows on a cast-iron cover set in the
// road, little wider than it: a rounded rim of dark iron, the field within enamelled in the
// guild's colour, the emblem standing proud of it in bright iron. In lots, the cover's radius and
// the emblem's reach on it.
const COVER = 0.2
const COVER_EMBLEM = 0.135
const IRON = linear('#4b515c')
const BRIGHT_IRON = linear('#aeb4bf')
const COVER_RIM = 0.024
const COVER_RIM_RISE = 0.01
const COVER_FIELD = 0.003
const COVER_RAISE = 0.007

function metalShade(view: BoardView, color: Rgb, normal: Vec3, gloss: number): Rgb {
    const tilt = 1 - normal[2]
    const metal = mix(color, STEEL_DARK, clamp(tilt * 6 - 0.2))
    const light = sunlight(normal)
    const h: Vec3 = [
        LIGHT[0] + view.toViewer[0],
        LIGHT[1] + view.toViewer[1],
        LIGHT[2] + view.toViewer[2]
    ]
    const hl = Math.hypot(h[0], h[1], h[2])
    const nh = Math.max(0, (normal[0] * h[0] + normal[1] * h[1] + normal[2] * h[2]) / hl)
    const shine = (nh ** 40 * 0.6 + nh ** 6 * 0.08) * gloss
    return [metal[0] * light[0] + shine, metal[1] * light[1] + shine, metal[2] * light[2] + shine]
}

function coverSurface(view: BoardView, emblems: Emblems, guild: Guild): Surface {
    const reach = COVER_EMBLEM
    return {
        top: COVER_RIM_RISE + 0.004,
        height: (x, y) => {
            const r = Math.hypot(x, y)
            if (r > COVER + 0.003) return undefined
            const field = COVER - COVER_RIM
            if (r > field) {
                const across = (r - field) / COVER_RIM
                return COVER_RIM_RISE * Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2))
            }
            const d = emblemDistance(emblems, guild, { x, y }, reach)
            const raised = d > 0 ? 0 : COVER_RAISE * Math.sqrt(1 - (1 - clamp(-d / 0.01)) ** 2)
            return COVER_FIELD + raised
        },
        shade: ([x, y], normal) => {
            const r = Math.hypot(x, y)
            const cover = clamp((COVER + 0.003 - r) / 0.006)
            if (r > COVER - COVER_RIM) return [metalShade(view, IRON, normal, 0.7), cover]
            // The cover's field enamelled in the guild's colour, the emblem bright iron.
            const d = emblemDistance(emblems, guild, { x, y }, reach)
            const raised = clamp(-d / 0.003 + 0.5)
            const field = lightGlaze(view, mix(EMBLEM[guild], [0, 0, 0], 0.15), normal)
            return [mix(field, metalShade(view, BRIGHT_IRON, normal, 0.8), raised), cover]
        }
    }
}

export function coverRaster(
    view: BoardView,
    emblems: Emblems,
    guild: Guild,
    pixels: number
): Raster {
    const reach = COVER + 0.01
    const a = view.local([-reach, reach, 0])
    const b = view.local([reach, -reach, 0])
    const box: Box = {
        x: a.x,
        y: a.y - view.lift(COVER_RIM_RISE),
        width: b.x - a.x,
        height: b.y - a.y + view.lift(COVER_RIM_RISE)
    }
    const surface = shiftedToOrigin(coverSurface(view, emblems, guild))
    const raster = renderSurface(view, surface, box, pixels)
    return { ...raster, anchorX: -box.x * pixels, anchorY: -box.y * pixels }
}

// The enamel inlaid in the glaze, standing a little proud of it, its edge rounded.
const INLAY_RISE = 0.012
const INLAY_ROUND = 0.018

function inlaySurface(view: BoardView, emblems: Emblems, guild: Guild): Surface {
    return {
        top: INLAY_RISE + 0.002,
        height: (x, y) => {
            const d = emblemDistance(emblems, guild, { x, y })
            if (d > 0.004) return undefined
            return INLAY_RISE * Math.sqrt(1 - (1 - clamp(-d / INLAY_ROUND)) ** 2)
        },
        shade: ([x, y], normal) => {
            const d = emblemDistance(emblems, guild, { x, y })
            const color = lightGlaze(view, enamelAt(emblems, guild, x), normal)
            return [color, clamp(-d / 0.004 + 0.5)]
        }
    }
}

export function emblemRaster(
    view: BoardView,
    emblems: Emblems,
    guild: Guild,
    pixels: number
): Raster {
    const reach = 1.35 * EMBLEM_REACH[emblems]
    const a = view.local([-reach, reach, 0])
    const b = view.local([reach, -reach, 0])
    const box: Box = {
        x: a.x,
        y: a.y - view.lift(INLAY_RISE),
        width: b.x - a.x,
        height: b.y - a.y + view.lift(INLAY_RISE)
    }
    const raster = renderSurface(
        view,
        shiftedToOrigin(inlaySurface(view, emblems, guild)),
        box,
        pixels
    )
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

// The frame: a band of dark glazed ceramic round the tiles, standing proud of them and rounded
// softly down to the tiles on its inner edge and to the table on its outer.
const FRAME_CROWN = FRAME_RISE * 1.3
const FRAME_ROUND = 0.09

function frameHeight(x: number, y: number): number | undefined {
    const outside = Math.max(-x, x - COLUMNS, -y, y - ROWS)
    if (outside <= 0) return undefined
    if (outside > RIM_WIDTH) return undefined
    const inner = smoothstep(0, FRAME_ROUND, outside)
    const outer = smoothstep(0, FRAME_ROUND, RIM_WIDTH - outside)
    return FRAME_CROWN * inner * (0.45 + 0.55 * outer)
}

const frameMottle = fractal2(noise2(151), 3)

// Deep blue-black, glazed and lit as the tiles are: mottled across its top, the glaze thinning
// paler as it rounds over the edges.
function frameSurface(view: BoardView): Surface {
    return {
        top: FRAME_CROWN + 0.002,
        height: frameHeight,
        shade: ([x, y], normal) => {
            const m = frameMottle(x * 6, y * 6)
            const color = mix(
                scale(FRAME_GLAZE, 0.9 + (m - 0.5) * 0.3),
                FRAME_GLAZE_EDGE,
                clamp((1 - normal[2]) * 2.2)
            )
            return [lightGlaze(view, color, normal), 1]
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
        const color = mix(FRAME_GLAZE, FRAME_GLAZE_EDGE, top * 0.8)
        return [[color[0] * lit * 1.4, color[1] * lit * 1.4, color[2] * lit * 1.4], 1]
    })
}

// The table: dark blue-grey slate, clouded broadly and grained finely, in a square that tiles.
// Its lighting is the table's own shade round the board (tableView.ts).
const SLATE = TABLE_SIZE
const SLATE_BASE = linear('#171c26')
const slateBroad = periodicNoise2(41, 6)
const slateMiddle = periodicNoise2(43, 21)
const slateFine = periodicNoise2(47, 128)

export function slateRaster(): Raster {
    return rasterOf(SLATE, SLATE, 0, 0, (i, j) => {
        const at = (noise: (x: number, y: number) => number, period: number) =>
            (noise((i / SLATE) * period, (j / SLATE) * period) - 0.5) / 0.2
        const slate =
            0.6 * at(slateBroad, 6) + 0.3 * at(slateMiddle, 21) + 0.25 * at(slateFine, 128)
        return [scale(SLATE_BASE, 1 + 0.13 * slate), 1]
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
