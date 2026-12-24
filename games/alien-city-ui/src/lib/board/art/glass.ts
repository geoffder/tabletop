// A dome: a solid cap of tinted glass resting on a lot, traced ray by ray. Through it the paving
// below shows magnified and bent, deeper in colour where the glass is thick; its surface mirrors
// the sky and a sharp sun; and the sunlight it gathers falls as a bright, coloured caustic inside
// its shadow. The paving under and round it is drawn too, so the look can stand over the board's
// own tiles. Only the /looks page runs this; rerun `pnpm run render-looks` after changing it.
import type { Guild } from '@tabletop/alien-city'
import type { BoardView, Vec3 } from '../view.js'
import { DOME_HEIGHT, DOME_SPHERE } from '../geometry.js'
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
    refract,
    sub,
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
    deep: {
        label: 'Deep',
        tints: { red: '#ff5a4a', blue: '#5f82ff', green: '#4fd97c', black: '#5d5a66' },
        reference: 0.22,
        gain: 1
    },
    clear: {
        label: 'Clear',
        tints: { red: '#ff8f80', blue: '#8aa6ff', green: '#86eaa6', black: '#8b8794' },
        reference: 0.25,
        gain: 1.4
    },
    crystal: {
        label: 'Crystal',
        tints: { red: '#ffb3a8', blue: '#b0c4ff', green: '#b5f2c8', black: '#a8a4b0' },
        reference: 0.25,
        gain: 1.6
    }
}

export const GLASS_STYLE = GLASS_STYLES.clear
const IOR = 1.52
const CENTRE_Z = DOME_HEIGHT - DOME_SPHERE

// The sphere's crossings along a ray, nearer first.
function sphereHits(origin: Vec3, d: Vec3): [number, number] | undefined {
    const oc = sub(origin, [0, 0, CENTRE_Z])
    const b = dot(oc, d)
    const c = dot(oc, oc) - DOME_SPHERE * DOME_SPHERE
    const disc = b * b - c
    if (disc < 0) return undefined
    const root = Math.sqrt(disc)
    return [-b - root, -b + root]
}

function normalAt(p: Vec3): Vec3 {
    return unit(sub(p, [0, 0, CENTRE_Z]))
}

function insideDome(p: Vec3): boolean {
    return p[2] >= -1e-9 && Math.hypot(p[0], p[1], p[2] - CENTRE_Z) <= DOME_SPHERE + 1e-9
}

// Sunlight on the ground round the dome as a share of open sun, by cell: what reaches it through
// the glass, gathered by tracing a dense beam of sun rays through the dome.
type Caustic = { cell: number; reach: number; size: number; light: Float32Array }

const CAUSTIC_CELL = 0.004
const BEAM_STEP = 0.0016

export function traceCaustic(tint: Rgb, reference: number, gain: number): Caustic {
    const reach = 0.75
    const size = Math.ceil((2 * reach) / CAUSTIC_CELL)
    const light = new Float32Array(size * size * 3)
    const down = times(LIGHT, -1)
    // Two axes across the beam.
    const across = unit([LIGHT[1], -LIGHT[0], 0])
    const beamUp = unit([
        across[1] * LIGHT[2] - across[2] * LIGHT[1],
        across[2] * LIGHT[0] - across[0] * LIGHT[2],
        across[0] * LIGHT[1] - across[1] * LIGHT[0]
    ])
    const span = DOME_SPHERE + 0.02
    const cellArea = CAUSTIC_CELL * CAUSTIC_CELL
    const photon = BEAM_STEP * BEAM_STEP
    const deposit = (p: Vec3, energy: Vec3) => {
        const i = Math.floor((p[0] + reach) / CAUSTIC_CELL)
        const j = Math.floor((p[1] + reach) / CAUSTIC_CELL)
        if (i < 0 || j < 0 || i >= size || j >= size) return
        const at = (j * size + i) * 3
        light[at] += (energy[0] * photon * gain) / cellArea
        light[at + 1] += (energy[1] * photon * gain) / cellArea
        light[at + 2] += (energy[2] * photon * gain) / cellArea
    }
    for (let a = -span; a <= span; a += BEAM_STEP) {
        for (let b = -span; b <= span; b += BEAM_STEP) {
            const start = add(add(times(LIGHT, 2), times(across, a)), times(beamUp, b))
            const hits = sphereHits(start, down)
            if (hits === undefined) continue
            const entry = add(start, times(down, hits[0]))
            if (entry[2] < 0) continue
            const n = normalAt(entry)
            const cos = -dot(down, n)
            const entering = 1 - fresnel(cos, 1 / IOR)
            let energy: Vec3 = [entering, entering, entering]
            let d = refract(down, n, 1 / IOR)
            let p = entry
            for (let bounce = 0; bounce < 4 && d !== undefined; bounce++) {
                const inner = sphereHits(p, d)
                const toSphere = inner ? inner[1] : Infinity
                const toGround = d[2] < 0 ? -p[2] / d[2] : Infinity
                if (toGround < toSphere) {
                    const g = add(p, times(d, toGround))
                    const tinted = absorbed(tint, toGround, reference)
                    deposit(g, [
                        energy[0] * tinted[0],
                        energy[1] * tinted[1],
                        energy[2] * tinted[2]
                    ])
                    break
                }
                const q = add(p, times(d, toSphere))
                const tinted = absorbed(tint, toSphere, reference)
                energy = [energy[0] * tinted[0], energy[1] * tinted[1], energy[2] * tinted[2]]
                const nq = times(normalAt(q), -1)
                const out = refract(d, nq, IOR)
                if (out !== undefined) {
                    const f = fresnel(-dot(d, nq), IOR)
                    if (out[2] < 0) {
                        const g = add(q, times(out, -q[2] / out[2]))
                        deposit(g, times(energy, 1 - f))
                    }
                    energy = times(energy, f)
                }
                d = reflect(d, nq)
                p = q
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

export function causticAt(caustic: Caustic, x: number, y: number): Rgb {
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

// Whether the dome stands between a point of the ground and the sun.
export function shaded(p: Vec3): boolean {
    const hits = sphereHits(p, LIGHT)
    if (hits === undefined) return false
    const [near, far] = hits
    for (const t of [near, far]) {
        if (t <= 1e-6) continue
        if (add(p, times(LIGHT, t))[2] >= 0) return true
    }
    return false
}

type Scene = { view: BoardView; guild: Guild; tint: Rgb; reference: number; caustic: Caustic }

// The paving at a point of the ground about the lot's middle, lit as it is with the dome there,
// and as the board's tiles draw it without one.
function ground(scene: Scene, x: number, y: number): { lit: Rgb; plain: Rgb } {
    const normal = groundNormal(x + 0.5, y + 0.5)
    const albedo = glazeAt(scene.guild, x + 0.5, y + 0.5, -groundHeight(x + 0.5, y + 0.5))
    const plain = lightGlaze(scene.view, albedo, normal)
    const p: Vec3 = [x, y, 0]
    const under = insideDome(p)
    const open = !under && !shaded(p)
    const sky = sunlight(normal, 0)
    const gathered = causticAt(scene.caustic, x, y)
    const lit: Rgb = open
        ? lightGlaze(scene.view, albedo, normal)
        : [
              albedo[0] * (sky[0] * (under ? 0.7 : 0.85) + gathered[0]),
              albedo[1] * (sky[1] * (under ? 0.7 : 0.85) + gathered[1]),
              albedo[2] * (sky[2] * (under ? 0.7 : 0.85) + gathered[2])
          ]
    return { lit, plain }
}

// What a ray inside the glass sees from `p` along `d`, `depth` bounces in.
function traceInside(scene: Scene, p: Vec3, d: Vec3, depth: number): Rgb {
    const inner = sphereHits(p, d)
    const toSphere = inner ? inner[1] : Infinity
    const toGround = d[2] < 0 ? -p[2] / d[2] : Infinity
    if (toGround < toSphere) {
        const g = add(p, times(d, toGround))
        const seen = ground(scene, g[0], g[1]).lit
        const tinted = absorbed(scene.tint, toGround, scene.reference)
        return [seen[0] * tinted[0], seen[1] * tinted[1], seen[2] * tinted[2]]
    }
    if (!Number.isFinite(toSphere)) return [0, 0, 0]
    const q = add(p, times(d, toSphere))
    const tinted = absorbed(scene.tint, toSphere, scene.reference)
    const n = times(normalAt(q), -1)
    const out = refract(d, n, IOR)
    const f = out === undefined ? 1 : fresnel(-dot(d, n), IOR)
    let color: Rgb = [0, 0, 0]
    if (out !== undefined) {
        const env = environment(out)
        color = [env[0] * (1 - f), env[1] * (1 - f), env[2] * (1 - f)]
    }
    if (depth < 4) {
        const back = traceInside(scene, q, reflect(d, n), depth + 1)
        color = [color[0] + back[0] * f, color[1] + back[1] * f, color[2] + back[2] * f]
    }
    return [color[0] * tinted[0], color[1] * tinted[1], color[2] * tinted[2]]
}

function sample(scene: Scene, sx: number, sy: number): Sample {
    const { origin, d } = viewRay(scene.view, sx, sy)
    const hits = sphereHits(origin, d)
    const groundT = -origin[2] / d[2]
    if (hits !== undefined && hits[0] < groundT) {
        const p = add(origin, times(d, hits[0]))
        if (p[2] >= 0) {
            const n = normalAt(p)
            const f = fresnel(-dot(d, n), 1 / IOR)
            const mirrored = environment(reflect(d, n))
            const into = refract(d, n, 1 / IOR)
            const through = into === undefined ? [0, 0, 0] : traceInside(scene, p, into, 0)
            const g = add(origin, times(d, groundT))
            return {
                color: [
                    mirrored[0] * f + through[0] * (1 - f),
                    mirrored[1] * f + through[1] * (1 - f),
                    mirrored[2] * f + through[2] * (1 - f)
                ],
                plain: ground(scene, g[0], g[1]).plain,
                opaque: true
            }
        }
    }
    const g = add(origin, times(d, groundT))
    const { lit, plain } = ground(scene, g[0], g[1])
    return { color: lit, plain, opaque: false }
}

export function domeRaster(
    view: BoardView,
    color: GlassColor,
    guild: Guild,
    pixels: number,
    style: GlassStyle = GLASS_STYLE
): Raster {
    const tint = linear(style.tints[color])
    const scene: Scene = {
        view,
        guild,
        tint,
        reference: style.reference,
        caustic: traceCaustic(tint, style.reference, style.gain)
    }
    return composeRaster(domeBox(view, DOME_HEIGHT), pixels, (sx, sy) => sample(scene, sx, sy))
}
