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
    scale,
    smoothstep,
    type Raster,
    type Rgb
} from './noise.js'
import { renderSurface, type Surface } from './heightfield.js'
import { polygonDistance, suitDistance, type Suit } from './suits.js'
import type { Emblems } from '../looks.js'
import { COVER, PAVED, SMALL_EMBLEM, STYLE, THEME, TINT } from '../prototype.js'

const RETRO_GROUND: Record<Guild, { glaze: Rgb; deep: Rgb }> = {
    [Guild.Red]: { glaze: linear('#f4977c'), deep: linear('#d8694f') },
    [Guild.Blue]: { glaze: linear('#7fd3cf'), deep: linear('#45a9ab') },
    [Guild.Green]: { glaze: linear('#c3df86'), deep: linear('#93b85a') },
    [Guild.Black]: { glaze: linear('#c9c0b0'), deep: linear('#9a9080') }
}

// PROTOTYPE: what each guild's pads glow at night.
const GLOW: Record<Guild, Rgb> = {
    [Guild.Red]: linear('#ff5a3c'),
    [Guild.Blue]: linear('#3fa8ff'),
    [Guild.Green]: linear('#3cff8a'),
    [Guild.Black]: linear('#c69bff')
}

const PALE_GROUND: Record<Guild, { glaze: Rgb; deep: Rgb }> = {
    [Guild.Red]: { glaze: linear('#e3a18e'), deep: linear('#c27a67') },
    [Guild.Blue]: { glaze: linear('#9ebde0'), deep: linear('#7697bd') },
    [Guild.Green]: { glaze: linear('#a6d4a2'), deep: linear('#7fae7c') },
    [Guild.Black]: { glaze: linear('#aeadab'), deep: linear('#87868a') }
}

export const GROUND = THEME === 'retro' ? RETRO_GROUND : PALE_GROUND

export const EMBLEM: Record<Guild, Rgb> = {
    [Guild.Red]: linear('#d4231c'),
    [Guild.Blue]: linear('#2443c8'),
    [Guild.Green]: linear('#179a3c'),
    [Guild.Black]: linear('#1b1a1f')
}

const SUNLIGHT: Rgb = [1.0, 0.97, 0.9]
const SKY: Rgb = [0.34, 0.37, 0.43]
const METAL = linear('#2a2e37')
const METAL_EDGE = linear('#8d96a6')
const GROUT = linear('#2c2f36')

const mottle = fractal2(noise2(5), 4)
const speck = fractal2(noise2(29), 2)

// How high the glaze stands at a point of the table: each tile a plate whose edges round down to
// a deep seam against the next tile, its four lots parted by a fine groove, each lot a paver
// swelling gently towards its middle.
const TILE_BEVEL = 0.075
const TILE_DROP = 0.05
const LOT_GROOVE = 0.022
const LOT_DEPTH = 0.014
const PILLOW = 0.012
const PILLOW_REACH = 0.32

const wrap = (value: number, period: number) => ((value % period) + period) % period

// A plot ring standing round each lot's middle, as wide as the medallion's bezel.
const RING_WIDTH = STYLE.ring?.width ?? 0.022
const RING_RISE = STYLE.ring?.rise ?? 0.008
const DISH = STYLE.dish ?? 0
const DISH_WALL = 0.05
const RING_RADIUS = STYLE.medallion - RING_WIDTH / 2

function fromLotMiddle(x: number, y: number): number {
    return Math.hypot(wrap(x, 1) - 0.5, wrap(y, 1) - 0.5)
}
// Crisp joints between lots: a narrow groove with steep walls, deep enough to fill with grout.
const CRISP_GROOVE = 0.03
const CRISP_DEPTH = 0.034

export function groundHeight(x: number, y: number): number {
    const u = wrap(x, 2)
    const v = wrap(y, 2)
    // Rounded at the tile's corners.
    const corner = STYLE.corner ?? 0
    const du = Math.min(u, 2 - u)
    const dv = Math.min(v, 2 - v)
    const toTileEdge =
        du < corner && dv < corner
            ? corner - Math.hypot(corner - du, corner - dv)
            : Math.min(du, dv)
    const bevel = -TILE_DROP * (1 - smoothstep(0, TILE_BEVEL, toTileEdge)) ** 2
    const toLotEdge = Math.min(Math.abs(u - 1), Math.abs(v - 1))
    const lx = wrap(x, 1)
    const ly = wrap(y, 1)
    const inLot = Math.min(lx, ly, 1 - lx, 1 - ly)
    const crisp = STYLE.lines === 'crisp'
    const groove = crisp
        ? -CRISP_DEPTH * (1 - smoothstep(CRISP_GROOVE * 0.6, CRISP_GROOVE, toLotEdge))
        : -LOT_DEPTH * (1 - smoothstep(0, LOT_GROOVE, toLotEdge))
    const pillow = crisp ? 0 : PILLOW * smoothstep(0, PILLOW_REACH, inLot) ** 1.5
    const r = Math.hypot(lx - 0.5, ly - 0.5)
    const fromRing = Math.abs(r - RING_RADIUS)
    const ring = STYLE.rings
        ? RING_RISE * Math.sqrt(Math.max(0, 1 - (fromRing / (RING_WIDTH / 2)) ** 2))
        : 0
    const inner = RING_RADIUS - RING_WIDTH / 2
    const dish = -DISH * (1 - smoothstep(inner - DISH_WALL, inner, r))
    return Math.min(bevel, groove) + pillow + Math.max(ring, dish)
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
// down into the dark grout between tiles.
export function glazeAt(guild: Guild, x: number, y: number, depth: number): Rgb {
    const { glaze, deep } = GROUND[guild]
    const m = mottle(x * 7.3, y * 7.3)
    const flecks = smoothstep(0.66, 0.72, speck(x * 31, y * 31)) * 0.18
    const sunk = Math.max(0, depth)
    let color = mix(glaze, deep, clamp(0.12 + (m - 0.5) * 0.22 + sunk * 9 + flecks))
    if (STYLE.glaze && STYLE.rings) {
        // Pooled deep against the ring's inner foot, thinned pale over its crest.
        const r = fromLotMiddle(x, y)
        const inside = RING_RADIUS - RING_WIDTH / 2 - r
        const pool = inside > 0 ? (1 - smoothstep(0, 0.045, inside)) ** 2 : 0
        const crest = clamp(1 - Math.abs(r - RING_RADIUS) / (RING_WIDTH / 2)) ** 2
        color = mix(color, deep, pool * STYLE.glaze.pool)
        const well = STYLE.well ?? 0
        const within = smoothstep(-0.004, 0.004, inside)
        color =
            well > 0
                ? mix(color, deep, within * well)
                : mix(color, [0.9, 0.88, 0.84], within * -well)
        color = mix(color, [0.92, 0.9, 0.86], crest * STYLE.glaze.thin)
    }
    const grout =
        STYLE.lines === 'crisp' ? smoothstep(0.012, 0.028, sunk) : smoothstep(0.022, 0.046, sunk)
    if (THEME === 'night') color = nightGlaze(guild, color, x, y)
    if (THEME === 'alien') color = opal(color, x, y, sunk)
    return mix(color, THEME === 'night' ? scale(GROUT, 0.6) : GROUT, grout)
}

// PROTOTYPE themes. At night the glaze is dark, and each lot's pad glows in its guild's light:
// brightest along the ring, a soft wash over the well.
function nightGlaze(guild: Guild, color: Rgb, x: number, y: number): Rgb {
    const dark = scale(color, 0.17)
    const r = fromLotMiddle(x, y)
    const ring = Math.exp(-(((r - RING_RADIUS) / (RING_WIDTH * 0.7)) ** 2))
    const halo = Math.exp(-(((r - RING_RADIUS) / 0.07) ** 2)) * 0.22
    const well = r < RING_RADIUS ? 0.05 + 0.06 * (r / RING_RADIUS) ** 4 : 0
    const glow = GLOW[guild]
    const k = ring * 0.95 + halo + well
    return [dark[0] + glow[0] * k, dark[1] + glow[1] * k, dark[2] + glow[2] * k]
}

const swirl = fractal2(noise2(47), 3)

// Mother-of-pearl: the glaze paled, with a play of colour drifting across it and turning faster
// down the bevels and round the rings.
function opal(color: Rgb, x: number, y: number, sunk: number): Rgb {
    const r = fromLotMiddle(x, y)
    const phase =
        swirl(x * 1.6, y * 1.6) * 5 + Math.exp(-(((r - RING_RADIUS) / 0.05) ** 2)) * 1.4 + sunk * 40
    const film: Rgb = [
        0.5 + 0.5 * Math.cos(phase),
        0.5 + 0.5 * Math.cos(phase - 2.1),
        0.5 + 0.5 * Math.cos(phase - 4.2)
    ]
    const pearl = mix(color, [0.86, 0.86, 0.9], 0.12)
    return mix(pearl, [film[0] * 0.9, film[1] * 0.9, film[2] * 0.95], 0.13)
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
    return (
        Math.max(0, nh) ** 60 * 0.18 * (STYLE.gloss ?? 1) +
        Math.max(0, nh) ** 12 * 0.025 * ((STYLE.gloss ?? 1) - 1)
    )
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

function looneyDistance(guild: Guild, p: Point): number {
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

// Each emblem is enamelled into its lot's glaze, and, once a locked street paves the lot over,
// on a porcelain medallion set into the paving in a bezel of bright steel: the bezel rounded
// proud of the road, the porcelain domed a little within it, the enamel proud of that.
export const MEDALLION = STYLE.medallion
const BEZEL = 0.03
const BEZEL_RISE = 0.016
const PORCELAIN_RISE = 0.008
const ENAMEL_RISE = 0.006
const ENAMEL_ROUND = 0.014

const PORCELAIN = linear('#efe9dc')
const STEEL = linear('#8c94a1')
const STEEL_DARK = linear('#3e444e')

function medallionHeight(emblems: Emblems, guild: Guild, x: number, y: number): number | undefined {
    const r = Math.hypot(x, y)
    if (r > MEDALLION + 0.003) return undefined
    const field = MEDALLION - BEZEL
    if (r > field) {
        const across = (r - field) / BEZEL
        return BEZEL_RISE * Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2))
    }
    const dome = PORCELAIN_RISE * (1 - (r / field) ** 2) * 0.4 + PORCELAIN_RISE * 0.6
    const d = emblemDistance(emblems, guild, { x, y })
    const enamel = d > 0 ? 0 : ENAMEL_RISE * Math.sqrt(1 - (1 - clamp(-d / ENAMEL_ROUND)) ** 2)
    return dome + enamel
}

function medallionSurface(view: BoardView, emblems: Emblems, guild: Guild): Surface {
    return {
        top: BEZEL_RISE + 0.004,
        height: (x, y) => medallionHeight(emblems, guild, x, y),
        shade: ([x, y], normal) => {
            const r = Math.hypot(x, y)
            const cover = clamp((MEDALLION + 0.003 - r) / 0.006)
            if (r > MEDALLION - BEZEL) {
                const tilt = 1 - normal[2]
                const metal = mix(STEEL, STEEL_DARK, clamp(tilt * 6 - 0.2))
                const light = sunlight(normal)
                const h: Vec3 = [
                    LIGHT[0] + view.toViewer[0],
                    LIGHT[1] + view.toViewer[1],
                    LIGHT[2] + view.toViewer[2]
                ]
                const hl = Math.hypot(h[0], h[1], h[2])
                const nh = Math.max(
                    0,
                    (normal[0] * h[0] + normal[1] * h[1] + normal[2] * h[2]) / hl
                )
                const shine = nh ** 40 * 0.6 + nh ** 6 * 0.08
                return [
                    [
                        metal[0] * light[0] + shine,
                        metal[1] * light[1] + shine,
                        metal[2] * light[2] + shine
                    ],
                    cover
                ]
            }
            const d = emblemDistance(emblems, guild, { x, y })
            const inEnamel = clamp(-d / 0.003 + 0.5)
            const enamel = enamelAt(emblems, guild, x)
            return [lightGlaze(view, mix(PORCELAIN, enamel, inEnamel), normal), 1]
        }
    }
}

// PROTOTYPE: the quieter emblems of a paved lot.
const IRON = linear('#4b515c')
const IRON_RAISED = linear('#79808c')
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
    const reach = SMALL_EMBLEM.cover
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
            const d = emblemDistance(emblems, guild, { x, y }, reach)
            const raised = clamp(-d / 0.003 + 0.5)
            if (TINT === 'emblem') {
                // Enamel filling the emblem, a bright keyline of iron round it.
                const keyline = clamp(1 - Math.abs(d + 0.002) / 0.006)
                const field = metalShade(view, mix(IRON, IRON_RAISED, keyline), normal, 0.5)
                const enamel = lightGlaze(view, enamelAt(emblems, guild, x), normal)
                return [mix(field, enamel, clamp(-d / 0.003 - 0.5)), cover]
            }
            if (TINT === 'field') {
                // The cover's field enamelled in the guild's colour, the emblem bright iron.
                const deepField = mix(EMBLEM[guild], [0, 0, 0], 0.15)
                const field = lightGlaze(view, deepField, normal)
                const iron = metalShade(view, linear('#aeb4bf'), normal, 0.8)
                return [mix(field, iron, raised), cover]
            }
            const color = mix(IRON, mix(IRON_RAISED, EMBLEM[guild], 0.3), raised)
            return [metalShade(view, color, normal, 0.3 + raised * 0.4), cover]
        }
    }
}

const LANE_PAINT = linear('#f6e7b8')

const PAINT_DISC = 0.155

function paintSurface(view: BoardView, emblems: Emblems, guild: Guild): Surface {
    if (TINT === 'field') {
        // A disc of the guild's colour painted on the road, the emblem left in lane paint.
        const reach = 0.105
        return {
            top: 0.002,
            height: (x, y) => (Math.hypot(x, y) > PAINT_DISC + 0.003 ? undefined : 0.001),
            shade: ([x, y], normal) => {
                const d = emblemDistance(emblems, guild, { x, y }, reach)
                const disc = clamp((PAINT_DISC - Math.hypot(x, y)) / 0.004 + 0.5)
                const paint = mix(EMBLEM[guild], LANE_PAINT, guild === Guild.Black ? 0.12 : 0.05)
                const color = mix(paint, LANE_PAINT, clamp(-d / 0.003 + 0.5))
                return [lightGlaze(view, color, normal), 0.92 * disc]
            }
        }
    }
    if (TINT === 'emblem') {
        // The emblem painted in the guild's colour, edged in lane paint.
        const reach = SMALL_EMBLEM.paint
        const edge = 0.012
        return {
            top: 0.002,
            height: (x, y) =>
                emblemDistance(emblems, guild, { x, y }, reach) > edge + 0.003 ? undefined : 0.001,
            shade: ([x, y], normal) => {
                const d = emblemDistance(emblems, guild, { x, y }, reach)
                const inside = clamp(-d / 0.003 + 0.5)
                const color = mix(
                    LANE_PAINT,
                    mix(enamelAt(emblems, guild, x), LANE_PAINT, 0.08),
                    inside
                )
                return [lightGlaze(view, color, normal), 0.92 * clamp((edge - d) / 0.003 + 0.5)]
            }
        }
    }
    const reach = SMALL_EMBLEM.paint
    return {
        top: 0.002,
        height: (x, y) =>
            emblemDistance(emblems, guild, { x, y }, reach) > 0.003 ? undefined : 0.001,
        shade: ([x, y], normal) => {
            const d = emblemDistance(emblems, guild, { x, y }, reach)
            const color = mix(LANE_PAINT, EMBLEM[guild], 0.45)
            return [lightGlaze(view, color, normal), 0.8 * clamp(-d / 0.003 + 0.5)]
        }
    }
}

export function medallionRaster(
    view: BoardView,
    emblems: Emblems,
    guild: Guild,
    pixels: number
): Raster {
    if (PAVED === 'cover' || PAVED === 'paint') {
        const reach =
            (PAVED === 'cover' ? COVER : Math.max(SMALL_EMBLEM.paint * 1.3, PAINT_DISC)) + 0.01
        const rise = PAVED === 'cover' ? COVER_RIM_RISE : 0.002
        const a = view.local([-reach, reach, 0])
        const b = view.local([reach, -reach, 0])
        const box: Box = {
            x: a.x,
            y: a.y - view.lift(rise),
            width: b.x - a.x,
            height: b.y - a.y + view.lift(rise)
        }
        const surface =
            PAVED === 'cover'
                ? coverSurface(view, emblems, guild)
                : paintSurface(view, emblems, guild)
        const raster = renderSurface(view, shiftedToOrigin(surface), box, pixels)
        return { ...raster, anchorX: -box.x * pixels, anchorY: -box.y * pixels }
    }
    const reach = MEDALLION + 0.01
    const a = view.local([-reach, reach, 0])
    const b = view.local([reach, -reach, 0])
    const box: Box = {
        x: a.x,
        y: a.y - view.lift(BEZEL_RISE),
        width: b.x - a.x,
        height: b.y - a.y + view.lift(BEZEL_RISE)
    }
    const raster = renderSurface(
        view,
        shiftedToOrigin(medallionSurface(view, emblems, guild)),
        box,
        pixels
    )
    return { ...raster, anchorX: -box.x * pixels, anchorY: -box.y * pixels }
}

// The enamel inlaid in the glaze, standing a little proud of it, its edge rounded.
const INLAY_RISE = 0.012
const INLAY_ROUND = 0.018

// PROTOTYPE: the retro board's starburst behind each emblem, eight long rays and eight short.
const BURST: Point[] = Array.from({ length: 32 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 16
    const step = index % 4
    const radius = step === 0 ? 0.31 : step === 2 ? 0.22 : 0.085
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
})
const BURST_GOLD = linear('#f2c14e')

function inlaySurface(view: BoardView, emblems: Emblems, guild: Guild): Surface {
    const burst = (x: number, y: number) =>
        THEME === 'retro' ? polygonDistance({ x, y }, BURST) : Infinity
    return {
        top: INLAY_RISE + 0.002,
        height: (x, y) => {
            const d = emblemDistance(emblems, guild, { x, y })
            const b = burst(x, y)
            if (d > 0.004 && b > 0.004) return undefined
            if (d > 0.004) return 0.003
            return INLAY_RISE * Math.sqrt(1 - (1 - clamp(-d / INLAY_ROUND)) ** 2)
        },
        shade: ([x, y], normal) => {
            let color = enamelAt(emblems, guild, x)
            if (THEME === 'night') color = mix(GLOW[guild], [1, 1, 1], 0.12)
            const d = emblemDistance(emblems, guild, { x, y })
            const inEmblem = clamp(-d / 0.004 + 0.5)
            const b = burst(x, y)
            const inBurst = clamp(-b / 0.004 + 0.5)
            const lit = lightGlaze(view, mix(BURST_GOLD, color, inEmblem), normal)
            if (THEME === 'night') {
                // Lit from within, as a sign is.
                return [
                    [
                        lit[0] * 0.3 + color[0] * 0.8,
                        lit[1] * 0.3 + color[1] * 0.8,
                        lit[2] * 0.3 + color[2] * 0.8
                    ],
                    inEmblem
                ]
            }
            return [lit, Math.max(inEmblem, inBurst)]
        }
    }
}

export function emblemRaster(
    view: BoardView,
    emblems: Emblems,
    guild: Guild,
    pixels: number
): Raster {
    const reach = THEME === 'retro' ? 0.32 : 1.2 * EMBLEM_REACH[emblems]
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
    const across = clamp((outside - CHAMFER * 0.5) / (RIM_WIDTH - CHAMFER * 0.5))
    const top =
        THEME === 'retro'
            ? FRAME_RISE * chamfer * (0.45 + 0.55 * Math.sin(Math.PI * across) ** 0.6)
            : FRAME_RISE * chamfer * (0.6 + 0.4 * round)
    if (THEME === 'alien')
        return top - GLYPH_DEPTH * (1 - smoothstep(-0.006, 0.006, glyphsAt(x, y)))
    if (THEME === 'retro') {
        const d = rivetsAt(x, y)
        return top + RIVET_RISE * Math.sqrt(clamp(-d / 0.03))
    }
    return top
}

// PROTOTYPE: the alien frame's border of invented glyphs, engraved along its far and right sides
// clear of the coordinates, each glyph a few strokes on a lattice of three by three.
const GLYPH = 0.3
const GLYPH_STROKE = 0.022
const GLYPH_DEPTH = 0.012
const LATTICE: Point[] = [
    { x: -1, y: 1 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: -1, y: -1 },
    { x: 0, y: -1 },
    { x: 1, y: -1 }
]
const STROKES: [number, number][] = [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
    [6, 7],
    [7, 8],
    [0, 3],
    [3, 6],
    [1, 4],
    [4, 7],
    [2, 5],
    [5, 8],
    [0, 4],
    [4, 8],
    [2, 4],
    [4, 6]
]
function hash(n: number): number {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return v - Math.floor(v)
}
function glyphDistance(index: number, u: number, v: number): number {
    let d = Infinity
    const half = GLYPH * 0.36
    for (let k = 0; k < STROKES.length; k++) {
        if (hash(index * 17 + k) > 0.3) continue
        const [a, b] = STROKES[k]
        const pa = LATTICE[a]
        const pb = LATTICE[b]
        const ax = pa.x * half,
            ay = pa.y * half,
            bx = pb.x * half,
            by = pb.y * half
        const dx = bx - ax,
            dy = by - ay
        const t = clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))
        d = Math.min(d, Math.hypot(u - ax - dx * t, v - ay - dy * t))
    }
    if (hash(index * 5 + 99) > 0.55) d = Math.min(d, Math.abs(Math.hypot(u, v) - half * 0.55))
    if (hash(index * 7 + 3) > 0.6) d = Math.min(d, Math.hypot(u, v - half * 1.25) - 0.004)
    return d - GLYPH_STROKE / 2
}
function glyphsAt(x: number, y: number): number {
    const band = RIM_WIDTH / 2
    if (y > ROWS && x > -0.1 && x < COLUMNS + 0.1) {
        const along = x + 0.05
        const index = Math.floor(along / (GLYPH * 1.1))
        const u = along - (index + 0.5) * GLYPH * 1.1
        return glyphDistance(index, u, y - ROWS - band)
    }
    if (x > COLUMNS && y > -0.1 && y < ROWS) {
        const along = y + 0.05
        const index = Math.floor(along / (GLYPH * 1.1)) + 100
        const u = along - (Math.floor(along / (GLYPH * 1.1)) + 0.5) * GLYPH * 1.1
        return glyphDistance(index, x - COLUMNS - band, u)
    }
    return Infinity
}

// PROTOTYPE: the retro frame's starburst rivets, at its corners and between every second lot of
// its far and right sides.
const RIVET_RISE = 0.012
const RIVET_STAR: Point[] = Array.from({ length: 16 }, (_, index) => {
    const angle = Math.PI / 4 + (index * Math.PI) / 8
    const radius = index % 4 === 0 ? 0.12 : index % 2 === 0 ? 0.07 : 0.035
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
})
function rivetsAt(x: number, y: number): number {
    const band = RIM_WIDTH / 2
    const spots: Point[] = [
        { x: -band, y: -band },
        { x: COLUMNS + band, y: -band },
        { x: -band, y: ROWS + band },
        { x: COLUMNS + band, y: ROWS + band }
    ]
    for (let c = 2; c < COLUMNS; c += 2) spots.push({ x: c, y: ROWS + band })
    for (let r = 2; r < ROWS; r += 2) spots.push({ x: COLUMNS + band, y: r })
    let d = Infinity
    for (const spot of spots) {
        if (Math.abs(x - spot.x) > 0.15 || Math.abs(y - spot.y) > 0.15) continue
        d = Math.min(d, polygonDistance({ x: x - spot.x, y: y - spot.y }, RIVET_STAR))
    }
    return d
}

const BRASS = linear('#d9b56a')
const RUNNING_LIGHT = linear('#5fe3ff')
const GLYPH_LIGHT = linear('#b78cff')

const brushed = noise2(71)

// Dark gunmetal, brushed along each side of the frame: its flat top holds a soft reflection of a
// sky brighter towards the sun, and only its rounded edges and the chamfer catch the light.
function frameSurface(view: BoardView): Surface {
    return {
        top: FRAME_RISE + 0.002,
        height: frameHeight,
        shade: ([x, y, z], normal) => {
            const alongX =
                Math.abs(y - ROWS / 2) - ROWS / 2 > Math.abs(x - COLUMNS / 2) - COLUMNS / 2
            const grain = alongX ? brushed(x * 3, y * 220) : brushed(x * 220, y * 3)
            const edge = smoothstep(0.7, 0.98, 1 - normal[2] + 0.6 * (1 - z / FRAME_RISE))
            const color = mix(scale(METAL, 0.88 + grain * 0.24), METAL_EDGE, clamp(edge * 0.7))
            const light = sunlight(normal)
            const h = [
                LIGHT[0] + view.toViewer[0],
                LIGHT[1] + view.toViewer[1],
                LIGHT[2] + view.toViewer[2]
            ]
            const hl = Math.hypot(h[0], h[1], h[2])
            const nh = Math.max(0, (normal[0] * h[0] + normal[1] * h[1] + normal[2] * h[2]) / hl)
            const sky = 0.012 + 0.03 * smoothstep(COLUMNS + ROWS, -ROWS, x - y)
            const shine = nh ** 600 * 0.9 + sky * (0.8 + grain * 0.4)
            const lit: Rgb = [
                color[0] * light[0] + shine,
                color[1] * light[1] + shine,
                color[2] * light[2] + shine
            ]
            const outside = Math.max(-x, x - COLUMNS, -y, y - ROWS)
            if (THEME === 'night') {
                // A strip of light running round the frame's outer edge.
                const strip = Math.exp(-(((outside - RIM_WIDTH + 0.07) / 0.012) ** 2))
                const halo = Math.exp(-(((outside - RIM_WIDTH + 0.07) / 0.04) ** 2)) * 0.25
                const k = strip * 1.4 + halo
                return [
                    [
                        lit[0] + RUNNING_LIGHT[0] * k,
                        lit[1] + RUNNING_LIGHT[1] * k,
                        lit[2] + RUNNING_LIGHT[2] * k
                    ],
                    1
                ]
            }
            if (THEME === 'alien') {
                const g = glyphsAt(x, y)
                const inGlyph = 1 - smoothstep(-0.004, 0.006, g)
                const halo = Math.exp(-((Math.max(0, g) / 0.02) ** 2)) * 0.12
                const k = inGlyph * 0.9 + halo
                return [
                    [
                        lit[0] * (1 - inGlyph * 0.6) + GLYPH_LIGHT[0] * k,
                        lit[1] * (1 - inGlyph * 0.6) + GLYPH_LIGHT[1] * k,
                        lit[2] * (1 - inGlyph * 0.6) + GLYPH_LIGHT[2] * k
                    ],
                    1
                ]
            }
            if (THEME === 'retro') {
                // Polished chrome, rounded across, mirroring a bright sky over a dark horizon;
                // the rivets brass.
                const rivet = 1 - smoothstep(-0.004, 0.004, rivetsAt(x, y))
                const v = view.toViewer
                const nv = normal[0] * v[0] + normal[1] * v[1] + normal[2] * v[2]
                const rz = 2 * nv * normal[2] - v[2]
                const env =
                    rz > 0.84
                        ? 0.62 + 0.25 * smoothstep(0.84, 1, rz)
                        : rz > 0.74
                          ? 0.3 + 0.32 * smoothstep(0.74, 0.84, rz)
                          : rz > 0.68
                            ? 0.035
                            : 0.14 + 0.12 * smoothstep(0.3, 0.68, rz)
                const chrome: Rgb = [env * 0.92, env * 0.96, env * 1.04]
                const brass = mix(BRASS, [0, 0, 0], 0.2)
                const base = mix(
                    chrome,
                    [brass[0] * light[0], brass[1] * light[1], brass[2] * light[2]],
                    rivet
                )
                const spark = nh ** 300 * 1.2
                return [[base[0] + spark, base[1] + spark, base[2] + spark], 1]
            }
            return [lit, 1]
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
