// A dome as a habitat: a thin shell of tinted glass set in a collar of anodised metal in its
// guild's colour, a cluster of pale buildings under it. The glass is clear where you look
// straight through it and deep in colour at its rim, where the line of sight runs along it; it
// mirrors the sky and the sun sharply; and the sunlight through it falls tinted on the paving,
// so its shadow is coloured light. The shell is thin enough that light crossing it keeps its
// direction. Only the /looks page runs this; rerun `pnpm run render-looks` after changing it.
import type { Guild } from '@tabletop/alien-city'
import type { BoardView, Vec3 } from '../view.js'
import { DOME_RADIUS } from '../geometry.js'
import { LIGHT } from './light.js'
import { linear, type Raster, type Rgb } from './noise.js'
import { glazeAt, groundHeight, lightGlaze, sunlight } from './city.js'
import {
    absorbed,
    add,
    composeRaster,
    domeBox,
    dot,
    environment,
    fresnel,
    groundNormal,
    reflect,
    times,
    unit,
    viewRay,
    type Sample
} from './optics.js'
import type { GlassColor } from './glass.js'

export type HabitatStyle = {
    label: string
    // The glass's colour after `reference` lots of it, and how thick the shell is.
    tints: Record<GlassColor, string>
    reference: number
    shell: number
    // The collar's anodised colour.
    collars: Record<GlassColor, string>
    // Whether buildings stand under the glass.
    buildings: boolean
}

export const HABITAT_STYLES: Record<string, HabitatStyle> = {
    habitat: {
        label: 'Habitat',
        tints: { red: '#ff6a5a', blue: '#6c8cff', green: '#5fe08a', black: '#6e6a78' },
        reference: 0.07,
        shell: 0.014,
        collars: { red: '#d5261d', blue: '#2a45d0', green: '#169a3e', black: '#1c1b21' },
        buildings: true
    },
    bubble: {
        label: 'Empty dome',
        tints: { red: '#ff5a4a', blue: '#5f7cff', green: '#4fd97c', black: '#5e5a68' },
        reference: 0.06,
        shell: 0.014,
        collars: { red: '#d5261d', blue: '#2a45d0', green: '#169a3e', black: '#1c1b21' },
        buildings: false
    }
}

export const HABITAT_STYLE = HABITAT_STYLES.habitat

const IOR = 1.52
// Nearly a hemisphere, so it reads as a dome from the side.
const HABITAT_HEIGHT = 0.31
const DOME_SPHERE = (DOME_RADIUS ** 2 + HABITAT_HEIGHT ** 2) / (2 * HABITAT_HEIGHT)
const CENTRE_Z = HABITAT_HEIGHT - DOME_SPHERE
const COLLAR_INNER = DOME_RADIUS - 0.01
const COLLAR_OUTER = DOME_RADIUS + 0.018
const COLLAR_HEIGHT = 0.026
const BUILDING: Rgb = linear('#ecebe6')

type Box = { kind: 'box'; x: number; y: number; hx: number; hy: number; h: number }
type Tower = { kind: 'tower'; x: number; y: number; r: number; h: number }
type Block = Box | Tower

const BLOCKS: readonly Block[] = [
    { kind: 'tower', x: 0.0, y: 0.02, r: 0.045, h: 0.19 },
    { kind: 'box', x: -0.11, y: -0.04, hx: 0.04, hy: 0.04, h: 0.07 },
    { kind: 'box', x: 0.11, y: -0.05, hx: 0.04, hy: 0.04, h: 0.1 },
    { kind: 'tower', x: 0.02, y: -0.15, r: 0.032, h: 0.055 }
]

type Hit = { t: number; normal: Vec3; what: 'ground' | 'block' | 'collar' }

function sphereSpan(o: Vec3, d: Vec3, radius: number): [number, number] | undefined {
    const oc: Vec3 = [o[0], o[1], o[2] - CENTRE_Z]
    const b = dot(oc, d)
    const c = dot(oc, oc) - radius * radius
    const disc = b * b - c
    if (disc < 0) return undefined
    const root = Math.sqrt(disc)
    return [-b - root, -b + root]
}

// The length of the ray inside the shell, above the tiles, between `from` and `to`.
function shellLength(o: Vec3, d: Vec3, from: number, to: number, shell: number): number {
    const span = (radius: number) => {
        const hit = sphereSpan(o, d, radius)
        if (hit === undefined) return 0
        let low = Math.max(hit[0], from)
        let high = Math.min(hit[1], to)
        // Above the collar only: the shell stands on it.
        if (Math.abs(d[2]) > 1e-9) {
            const tz = (COLLAR_HEIGHT - o[2]) / d[2]
            if (d[2] > 0) low = Math.max(low, tz)
            else high = Math.min(high, tz)
        } else if (o[2] < COLLAR_HEIGHT) {
            return 0
        }
        return Math.max(0, high - low)
    }
    return span(DOME_SPHERE) - span(DOME_SPHERE - shell)
}

function hitBlock(o: Vec3, d: Vec3, block: Block): { t: number; normal: Vec3 } | undefined {
    if (block.kind === 'box') {
        let low = -Infinity
        let high = Infinity
        let normal: Vec3 = [0, 0, 1]
        const axes: [number, number, number, Vec3][] = [
            [o[0] - block.x, d[0], block.hx, [1, 0, 0]],
            [o[1] - block.y, d[1], block.hy, [0, 1, 0]],
            [o[2] - block.h / 2, d[2], block.h / 2, [0, 0, 1]]
        ]
        for (const [p, v, half, axis] of axes) {
            if (Math.abs(v) < 1e-12) {
                if (Math.abs(p) > half) return undefined
                continue
            }
            let t0 = (-half - p) / v
            let t1 = (half - p) / v
            let sign = -1
            if (t0 > t1) {
                ;[t0, t1] = [t1, t0]
                sign = 1
            }
            if (t0 > low) {
                low = t0
                normal = times(axis, sign)
            }
            high = Math.min(high, t1)
        }
        return low <= high && low > 1e-7 ? { t: low, normal } : undefined
    }
    const px = o[0] - block.x
    const py = o[1] - block.y
    let best: { t: number; normal: Vec3 } | undefined
    const a = d[0] * d[0] + d[1] * d[1]
    if (a > 1e-12) {
        const b = px * d[0] + py * d[1]
        const c = px * px + py * py - block.r * block.r
        const disc = b * b - a * c
        if (disc >= 0) {
            const t = (-b - Math.sqrt(disc)) / a
            const z = o[2] + d[2] * t
            if (t > 1e-7 && z >= 0 && z <= block.h) {
                best = { t, normal: unit([px + d[0] * t, py + d[1] * t, 0]) }
            }
        }
    }
    if (Math.abs(d[2]) > 1e-12) {
        const t = (block.h - o[2]) / d[2]
        const x = px + d[0] * t
        const y = py + d[1] * t
        if (t > 1e-7 && x * x + y * y <= block.r * block.r && (best === undefined || t < best.t)) {
            best = { t, normal: [0, 0, 1] }
        }
    }
    return best
}

// The collar: a ring of metal round the shell's foot, its outer face and flat top.
function hitCollar(o: Vec3, d: Vec3): { t: number; normal: Vec3 } | undefined {
    let best: { t: number; normal: Vec3 } | undefined
    const consider = (t: number, normal: Vec3) => {
        if (t > 1e-7 && (best === undefined || t < best.t)) best = { t, normal }
    }
    if (Math.abs(d[2]) > 1e-12) {
        const t = (COLLAR_HEIGHT - o[2]) / d[2]
        const r = Math.hypot(o[0] + d[0] * t, o[1] + d[1] * t)
        if (r >= COLLAR_INNER && r <= COLLAR_OUTER) consider(t, [0, 0, 1])
    }
    const a = d[0] * d[0] + d[1] * d[1]
    if (a > 1e-12) {
        for (const [radius, outward] of [
            [COLLAR_OUTER, 1],
            [COLLAR_INNER, -1]
        ] as const) {
            const b = o[0] * d[0] + o[1] * d[1]
            const c = o[0] * o[0] + o[1] * o[1] - radius * radius
            const disc = b * b - a * c
            if (disc < 0) continue
            for (const sign of [-1, 1]) {
                const t = (-b + sign * Math.sqrt(disc)) / a
                const z = o[2] + d[2] * t
                if (z < 0 || z > COLLAR_HEIGHT) continue
                const p: Vec3 = [o[0] + d[0] * t, o[1] + d[1] * t, 0]
                consider(t, times(unit(p), outward))
            }
        }
    }
    return best
}

function nearest(o: Vec3, d: Vec3, buildings: boolean): Hit | undefined {
    let best: Hit | undefined
    const consider = (t: number, normal: Vec3, what: Hit['what']) => {
        if (t > 1e-7 && (best === undefined || t < best.t)) best = { t, normal, what }
    }
    if (d[2] < 0) consider(-o[2] / d[2], [0, 0, 1], 'ground')
    for (const block of buildings ? BLOCKS : []) {
        const hit = hitBlock(o, d, block)
        if (hit) consider(hit.t, hit.normal, 'block')
    }
    const collar = hitCollar(o, d)
    if (collar) consider(collar.t, collar.normal, 'collar')
    return best
}

type Scene = { view: BoardView; guild: Guild; tint: Rgb; collar: Rgb; style: HabitatStyle }

// The sunlight reaching a point: blocked by the buildings and the collar, tinted by the shell.
function sunAt(scene: Scene, p: Vec3): Rgb {
    const hit = nearest(p, LIGHT, scene.style.buildings)
    if (hit && hit.what !== 'ground') return [0, 0, 0]
    const length = shellLength(p, LIGHT, 0, 10, scene.style.shell)
    if (length <= 0) return [1, 1, 1]
    const loss = (1 - fresnel(0.8, 1 / IOR)) ** 2
    const tinted = absorbed(scene.tint, length, scene.style.reference)
    return [tinted[0] * loss, tinted[1] * loss, tinted[2] * loss]
}

function insideShell(p: Vec3): boolean {
    return Math.hypot(p[0], p[1], p[2] - CENTRE_Z) < DOME_SPHERE
}

function lit(scene: Scene, p: Vec3, normal: Vec3, albedo: Rgb, gloss: number): Rgb {
    const sun = sunAt(scene, p)
    const diffuse = Math.max(0, dot(normal, LIGHT))
    const sky = sunlight(normal, 0)
    // Under the glass the sky comes through it too.
    const under = insideShell(p)
    const skyTint: Rgb = under
        ? absorbed(scene.tint, scene.style.shell * 1.4, scene.style.reference)
        : [1, 1, 1]
    const half = unit(add(LIGHT, scene.view.toViewer))
    const shine = Math.max(0, dot(normal, half)) ** 40 * gloss
    return [
        albedo[0] * (sky[0] * skyTint[0] + sun[0] * diffuse) + shine * sun[0],
        albedo[1] * (sky[1] * skyTint[1] + sun[1] * diffuse) + shine * sun[1],
        albedo[2] * (sky[2] * skyTint[2] + sun[2] * diffuse) + shine * sun[2]
    ]
}

function shade(scene: Scene, o: Vec3, d: Vec3, hit: Hit): Rgb {
    const p = add(o, times(d, hit.t))
    if (hit.what === 'block') return lit(scene, p, hit.normal, BUILDING, 0.2)
    if (hit.what === 'collar') {
        const mirrored = environment(reflect(d, hit.normal))
        const base = lit(scene, p, hit.normal, scene.collar, 0.6)
        return [
            base[0] * 0.75 + mirrored[0] * scene.collar[0] * 0.5,
            base[1] * 0.75 + mirrored[1] * scene.collar[1] * 0.5,
            base[2] * 0.75 + mirrored[2] * scene.collar[2] * 0.5
        ]
    }
    // The paving lit as the board's tiles light it, its sunlight and sheen through the glass.
    const normal = groundNormal(p[0] + 0.5, p[1] + 0.5)
    const albedo = glazeAt(
        scene.guild,
        p[0] + 0.5,
        p[1] + 0.5,
        -groundHeight(p[0] + 0.5, p[1] + 0.5)
    )
    const sky = lightGlaze(scene.view, albedo, normal, 0)
    const full = lightGlaze(scene.view, albedo, normal)
    const sun = sunAt(scene, p)
    const skyTint: Rgb = insideShell(p)
        ? absorbed(scene.tint, scene.style.shell * 1.4, scene.style.reference)
        : [1, 1, 1]
    const channel = (c: number) => sky[c] * skyTint[c] + (full[c] - sky[c]) * sun[c]
    return [channel(0), channel(1), channel(2)]
}

function plainGround(scene: Scene, p: Vec3): Rgb {
    const normal = groundNormal(p[0] + 0.5, p[1] + 0.5)
    const albedo = glazeAt(
        scene.guild,
        p[0] + 0.5,
        p[1] + 0.5,
        -groundHeight(p[0] + 0.5, p[1] + 0.5)
    )
    return lightGlaze(scene.view, albedo, normal)
}

function sample(scene: Scene, sx: number, sy: number): Sample {
    const { origin, d } = viewRay(scene.view, sx, sy)
    const groundT = -origin[2] / d[2]
    const plain = plainGround(scene, add(origin, times(d, groundT)))
    const hit = nearest(origin, d, scene.style.buildings)
    if (hit === undefined) return { color: [0, 0, 0], plain, opaque: false }
    const color = shade(scene, origin, d, hit)
    const outer = sphereSpan(origin, d, DOME_SPHERE)
    const glass = shellLength(origin, d, 0, hit.t, scene.style.shell)
    const throughGlass = glass > 0 && outer !== undefined
    if (!throughGlass) {
        return { color, plain, opaque: hit.what !== 'ground' }
    }
    // The shell's near face: what it mirrors, and what it lets through, tinted by the glass the
    // line of sight crosses.
    const entry = add(origin, times(d, outer[0]))
    const front = entry[2] >= COLLAR_HEIGHT
    const normal = unit([entry[0], entry[1], entry[2] - CENTRE_Z])
    const f = front ? fresnel(-dot(d, normal), 1 / IOR) : 0
    const mirrored = front ? environment(reflect(d, normal)) : [0, 0, 0]
    const tinted = absorbed(scene.tint, glass, scene.style.reference)
    // Every face crossed loses a little more to reflection.
    const passes = (1 - fresnel(0.85, 1 / IOR)) ** 2
    const through: Rgb = [
        color[0] * tinted[0] * passes,
        color[1] * tinted[1] * passes,
        color[2] * tinted[2] * passes
    ]
    return {
        color: [
            mirrored[0] * f + through[0] * (1 - f),
            mirrored[1] * f + through[1] * (1 - f),
            mirrored[2] * f + through[2] * (1 - f)
        ],
        plain,
        opaque: true
    }
}

export function habitatRaster(
    view: BoardView,
    color: GlassColor,
    guild: Guild,
    pixels: number,
    style: HabitatStyle = HABITAT_STYLE
): Raster {
    const scene: Scene = {
        view,
        guild,
        tint: linear(style.tints[color]),
        collar: linear(style.collars[color]),
        style
    }
    return composeRaster(domeBox(view, HABITAT_HEIGHT), pixels, (sx, sy) => sample(scene, sx, sy))
}
