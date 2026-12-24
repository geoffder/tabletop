// A dome as a polished glass bead: a cabochon of tinted glass, rounded over and down to a flat
// back that rests on the lot, traced ray by ray. Light refracts in through the crown and the flat
// back mirrors whatever meets it steeper than the critical angle, so the bead glows from inside;
// the colour deepens where the glass is thick and clears where it is thin; the crown mirrors a
// bright window and the sun crisply; and the light it gathers falls through the back as a bright
// coloured caustic in its shadow. The paving under and round it is drawn too, so the look can
// stand over the board's own tiles. Only the /looks page runs this; rerun `pnpm run render-looks`
// after changing it.
import type { Guild } from '@tabletop/alien-city'
import type { BoardView, Vec3 } from '../view.js'
import { DOME_RADIUS } from '../geometry.js'
import { LIGHT } from './light.js'
import { linear, type Raster, type Rgb } from './noise.js'
import { glazeAt, groundHeight, lightGlaze } from './city.js'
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
    refract,
    times,
    unit,
    viewRay,
    type Sample
} from './optics.js'

export type GlassColor = 'red' | 'blue' | 'green' | 'black'

// The colour light keeps after passing `reference` lots of the glass, and how strongly the
// sunlight it gathers shows.
export type GlassStyle = {
    label: string
    tints: Record<GlassColor, string>
    reference: number
    gain: number
}

export const GLASS_STYLES: Record<string, GlassStyle> = {
    bead: {
        label: 'Bead',
        tints: { red: '#ff3b2a', blue: '#3d6bff', green: '#2fd964', black: '#3c3a44' },
        reference: 0.3,
        gain: 1
    },
    jewel: {
        label: 'Jewel',
        tints: { red: '#f01c10', blue: '#2350f5', green: '#14c24a', black: '#2a2830' },
        reference: 0.22,
        gain: 1.2
    }
}

export const GLASS_STYLE = GLASS_STYLES.bead

const IOR = 1.52
// An ellipsoid's top `BEAD_HEIGHT` above its flat back: its middle a little above the lot, so the
// side rounds down almost upright before meeting the back.
const BEAD_HEIGHT = 0.27
const BEAD_CENTRE = 0.035
const BEAD_HALF = BEAD_HEIGHT - BEAD_CENTRE
const BEAD_RADIUS = DOME_RADIUS / Math.sqrt(1 - (BEAD_CENTRE / BEAD_HALF) ** 2)
const BACK_RADIUS = DOME_RADIUS
const DEPTH = 7
const FAINT = 0.01

// The ellipsoid's crossings along a ray, nearer first, found in the space that makes it a sphere.
function shellHits(o: Vec3, d: Vec3): [number, number] | undefined {
    const k = BEAD_RADIUS / BEAD_HALF
    const oz = (o[2] - BEAD_CENTRE) * k
    const dz = d[2] * k
    const a = d[0] * d[0] + d[1] * d[1] + dz * dz
    const b = o[0] * d[0] + o[1] * d[1] + oz * dz
    const c = o[0] * o[0] + o[1] * o[1] + oz * oz - BEAD_RADIUS * BEAD_RADIUS
    const disc = b * b - a * c
    if (disc < 0) return undefined
    const root = Math.sqrt(disc)
    return [(-b - root) / a, (-b + root) / a]
}

function shellNormal(p: Vec3): Vec3 {
    return unit([
        p[0] / BEAD_RADIUS ** 2,
        p[1] / BEAD_RADIUS ** 2,
        (p[2] - BEAD_CENTRE) / BEAD_HALF ** 2
    ])
}

// The first face of the bead a ray from outside meets: its crown or its back.
function entering(o: Vec3, d: Vec3): { t: number; normal: Vec3 } | undefined {
    const hits = shellHits(o, d)
    if (hits === undefined) return undefined
    const t = hits[0]
    if (t > 1e-7) {
        const p = add(o, times(d, t))
        if (p[2] >= 0) return { t, normal: shellNormal(p) }
    }
    // Below the back's plane the shell is cut away: a ray rising there meets the back.
    if (d[2] > 0 && o[2] < 0) {
        const tb = -o[2] / d[2]
        const p = add(o, times(d, tb))
        if (Math.hypot(p[0], p[1]) <= BACK_RADIUS) return { t: tb, normal: [0, 0, -1] }
    }
    return undefined
}

// The face a ray inside the bead leaves by: its crown or its back, the normal facing out.
function leaving(o: Vec3, d: Vec3): { t: number; normal: Vec3; back: boolean } {
    const hits = shellHits(o, d)
    const crown = hits ? hits[1] : Infinity
    const back = d[2] < 0 ? -o[2] / d[2] : Infinity
    if (back < crown) return { t: back, normal: [0, 0, -1], back: true }
    return { t: crown, normal: shellNormal(add(o, times(d, crown))), back: false }
}

type Caustic = { cell: number; reach: number; size: number; light: Float32Array }

const CAUSTIC_CELL = 0.0035
const BEAM_STEP = 0.0012

// Sunlight reaching the lot through the bead, as a share of open sun on each cell, gathered by
// tracing a dense beam of sun rays through it.
function traceCaustic(tint: Rgb, reference: number, gain: number): Caustic {
    const reach = 0.8
    const size = Math.ceil((2 * reach) / CAUSTIC_CELL)
    const light = new Float32Array(size * size * 3)
    const down = times(LIGHT, -1)
    const across = unit([LIGHT[1], -LIGHT[0], 0])
    const beamUp: Vec3 = [
        across[1] * LIGHT[2] - across[2] * LIGHT[1],
        across[2] * LIGHT[0] - across[0] * LIGHT[2],
        across[0] * LIGHT[1] - across[1] * LIGHT[0]
    ]
    const span = BEAD_RADIUS + 0.02
    const share = (gain * BEAM_STEP * BEAM_STEP) / (CAUSTIC_CELL * CAUSTIC_CELL)
    const deposit = (p: Vec3, energy: Vec3) => {
        const i = Math.floor((p[0] + reach) / CAUSTIC_CELL)
        const j = Math.floor((p[1] + reach) / CAUSTIC_CELL)
        if (i < 0 || j < 0 || i >= size || j >= size) return
        const at = (j * size + i) * 3
        for (let c = 0; c < 3; c++) light[at + c] += energy[c] * share
    }
    for (let a = -span; a <= span; a += BEAM_STEP) {
        for (let b = -span; b <= span; b += BEAM_STEP) {
            const start = add(add(times(LIGHT, 2), times(across, a)), times(beamUp, b))
            const hit = entering(start, down)
            if (hit === undefined) continue
            const p = add(start, times(down, hit.t))
            const into = refract(down, hit.normal, 1 / IOR)
            if (into === undefined) continue
            const kept = 1 - fresnel(-dot(down, hit.normal), 1 / IOR)
            let energy: Vec3 = [kept, kept, kept]
            let d: Vec3 = into
            let at = p
            for (let bounce = 0; bounce < 5; bounce++) {
                const exit = leaving(at, d)
                const q = add(at, times(d, exit.t))
                const tinted = absorbed(tint, exit.t, reference)
                energy = [energy[0] * tinted[0], energy[1] * tinted[1], energy[2] * tinted[2]]
                const n = exit.normal
                const out = refract(d, times(n, -1), IOR)
                const f = out === undefined ? 1 : fresnel(dot(d, n), IOR)
                if (out !== undefined) {
                    if (exit.back) deposit(q, times(energy, 1 - f))
                    else if (out[2] < 0)
                        deposit(add(q, times(out, -q[2] / out[2])), times(energy, 1 - f))
                }
                energy = times(energy, f)
                if (energy[0] + energy[1] + energy[2] < 0.01) break
                d = reflect(d, n)
                at = q
            }
        }
    }
    return { cell: CAUSTIC_CELL, reach, size, light: blurred(light, size) }
}

function blurred(light: Float32Array, size: number): Float32Array {
    const kernel = [0.06, 0.24, 0.4, 0.24, 0.06]
    const pass = (from: Float32Array, dx: number, dy: number) => {
        const to = new Float32Array(from.length)
        for (let j = 0; j < size; j++) {
            for (let i = 0; i < size; i++) {
                for (let c = 0; c < 3; c++) {
                    let sum = 0
                    for (let k = -2; k <= 2; k++) {
                        const ii = Math.min(size - 1, Math.max(0, i + k * dx))
                        const jj = Math.min(size - 1, Math.max(0, j + k * dy))
                        sum += from[(jj * size + ii) * 3 + c] * kernel[k + 2]
                    }
                    to[(j * size + i) * 3 + c] = sum
                }
            }
        }
        return to
    }
    return pass(pass(light, 1, 0), 0, 1)
}

function causticAt(caustic: Caustic, x: number, y: number): Rgb {
    const fi = (x + caustic.reach) / caustic.cell - 0.5
    const fj = (y + caustic.reach) / caustic.cell - 0.5
    const i = Math.floor(fi)
    const j = Math.floor(fj)
    const u = fi - i
    const v = fj - j
    const read = (ii: number, jj: number, c: number) =>
        ii < 0 || jj < 0 || ii >= caustic.size || jj >= caustic.size
            ? 0
            : caustic.light[(jj * caustic.size + ii) * 3 + c]
    const channel = (c: number) =>
        read(i, j, c) * (1 - u) * (1 - v) +
        read(i + 1, j, c) * u * (1 - v) +
        read(i, j + 1, c) * (1 - u) * v +
        read(i + 1, j + 1, c) * u * v
    return [channel(0), channel(1), channel(2)]
}

// What a bead rests on: a guild's paving, or the ceramic of the panels, where the cards and the
// action panel show the domes.
export type DomeGround = Guild | 'panel'

type Scene = {
    view: BoardView
    ground: DomeGround
    panel: Rgb
    tint: Rgb
    reference: number
    caustic: Caustic
}

const PANEL = '#e8e6e1'
const UP: Vec3 = [0, 0, 1]

// The colour that, lit as the paving is, the look shows as the panels' `PANEL`.
function panelAlbedo(view: BoardView): Rgb {
    const shine = lightGlaze(view, [0, 0, 0], UP)
    const light = lightGlaze(view, [1, 1, 1], UP)
    const toned = (t: number) => (t < 0.8 ? t : 0.8 - 0.2 * Math.log(1 - (t - 0.8) / 0.2))
    const target = linear(PANEL)
    const channel = (c: number) => (toned(target[c]) - shine[c]) / (light[c] - shine[c])
    return [channel(0), channel(1), channel(2)]
}

// The paving at a point of the lot, lit as it is with the bead there, and as the board's tiles
// draw it without one: its open sunlight where the bead does not stand in the way, and what the
// bead lets through.
function ground(scene: Scene, x: number, y: number): { lit: Rgb; plain: Rgb } {
    const onPanel = scene.ground === 'panel'
    const normal = onPanel ? UP : groundNormal(x + 0.5, y + 0.5)
    const albedo =
        scene.ground === 'panel'
            ? scene.panel
            : glazeAt(scene.ground, x + 0.5, y + 0.5, -groundHeight(x + 0.5, y + 0.5))
    const full = lightGlaze(scene.view, albedo, normal)
    const sky = lightGlaze(scene.view, albedo, normal, 0)
    const p: Vec3 = [x, y, 0.0005]
    const under = Math.hypot(x, y) <= BACK_RADIUS
    const sunward = shellHits(p, LIGHT)
    const chord = sunward ? Math.max(0, sunward[1] - Math.max(0, sunward[0])) : 0
    const blocked = under || chord > 0
    const gathered = causticAt(scene.caustic, x, y)
    // Under the bead the sky reaches the paving only through the glass; in its shadow, light
    // scattered on through the glass tints the paving its colour.
    const skyShare: Vec3 = under
        ? times(absorbed(scene.tint, 0.18, scene.reference), 0.95)
        : blocked
          ? [0.85, 0.85, 0.85]
          : [1, 1, 1]
    const glow = blocked && !under ? absorbed(scene.tint, chord, scene.reference) : [0, 0, 0]
    const sun = blocked ? 0 : 1
    const channel = (c: number) =>
        sky[c] * skyShare[c] + (full[c] - sky[c]) * (sun + 0.3 * glow[c]) + albedo[c] * gathered[c]
    return { lit: [channel(0), channel(1), channel(2)], plain: full }
}

// What a ray inside the glass from `p` along `d` brings back, `weight` its remaining share.
function inside(scene: Scene, p: Vec3, d: Vec3, depth: number, weight: number): Rgb {
    const exit = leaving(p, d)
    const q = add(p, times(d, exit.t))
    const tinted = absorbed(scene.tint, exit.t, scene.reference)
    const n = exit.normal
    const out = refract(d, times(n, -1), IOR)
    const f = out === undefined ? 1 : fresnel(dot(d, n), IOR)
    let color: Rgb = [0, 0, 0]
    if (out !== undefined) {
        // Through the back, the paving it rests on; through the crown, the world beyond.
        const seen = exit.back ? ground(scene, q[0], q[1]).lit : outside(scene, q, out, depth + 1)
        color = [seen[0] * (1 - f), seen[1] * (1 - f), seen[2] * (1 - f)]
    }
    if (depth < DEPTH && weight * f > FAINT) {
        const back = inside(scene, q, reflect(d, n), depth + 1, weight * f)
        color = [color[0] + back[0] * f, color[1] + back[1] * f, color[2] + back[2] * f]
    }
    return [color[0] * tinted[0], color[1] * tinted[1], color[2] * tinted[2]]
}

// What a ray in the air from `p` along `d` meets: the bead, the paving, or the sky.
function outside(scene: Scene, p: Vec3, d: Vec3, depth: number): Rgb {
    const hit = entering(p, d)
    if (hit !== undefined && depth < DEPTH) {
        const q = add(p, times(d, hit.t))
        const f = fresnel(-dot(d, hit.normal), 1 / IOR)
        const mirrored = environment(reflect(d, hit.normal))
        const into = refract(d, hit.normal, 1 / IOR)
        const through = into === undefined ? [0, 0, 0] : inside(scene, q, into, depth + 1, 1 - f)
        return [
            mirrored[0] * f + through[0] * (1 - f),
            mirrored[1] * f + through[1] * (1 - f),
            mirrored[2] * f + through[2] * (1 - f)
        ]
    }
    if (d[2] < 0) {
        const g = add(p, times(d, -p[2] / d[2]))
        return ground(scene, g[0], g[1]).lit
    }
    return environment(d)
}

function sample(scene: Scene, sx: number, sy: number): Sample {
    const { origin, d } = viewRay(scene.view, sx, sy)
    const groundT = -origin[2] / d[2]
    const g = add(origin, times(d, groundT))
    const hit = entering(origin, d)
    if (hit !== undefined && hit.t < groundT) {
        return {
            color: outside(scene, origin, d, 0),
            plain: ground(scene, g[0], g[1]).plain,
            opaque: true
        }
    }
    const { lit, plain } = ground(scene, g[0], g[1])
    return { color: lit, plain, opaque: false }
}

export function domeRaster(
    view: BoardView,
    color: GlassColor,
    ground: DomeGround,
    pixels: number,
    style: GlassStyle = GLASS_STYLE
): Raster {
    const tint = linear(style.tints[color])
    const scene: Scene = {
        view,
        ground,
        panel: panelAlbedo(view),
        tint,
        reference: style.reference,
        caustic: traceCaustic(tint, style.reference, style.gain)
    }
    return composeRaster(domeBox(view, BEAD_HEIGHT), pixels, (sx, sy) => sample(scene, sx, sy))
}
