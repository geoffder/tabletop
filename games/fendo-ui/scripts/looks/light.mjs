// What every look is lit and grained by: noise, the woods and paints, the lamp, and a sphere tracer
// over signed distances seen from the near side of the table. Units are squares. View: orthographic,
// screen u = x, screen up v = y * tilt + z * rise, rise = √(1 − tilt²); straight down at tilt 1.

function hash3(x, y, z, seed) {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144665) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
}

function smooth(t) {
    return t * t * (3 - 2 * t)
}

export function noise3(x, y, z, seed = 0) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const zi = Math.floor(z)
    const xf = smooth(x - xi)
    const yf = smooth(y - yi)
    const zf = smooth(z - zi)
    let result = 0
    for (let dz = 0; dz < 2; dz++) {
        for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
                const w = (dx ? xf : 1 - xf) * (dy ? yf : 1 - yf) * (dz ? zf : 1 - zf)
                result += w * hash3(xi + dx, yi + dy, zi + dz, seed)
            }
        }
    }
    return result * 2 - 1
}

export function fbm(x, y, z, seed, octaves = 4) {
    let sum = 0
    let amp = 0.5
    let freq = 1
    for (let o = 0; o < octaves; o++) {
        sum += amp * noise3(x * freq, y * freq, z * freq, seed + o * 17)
        freq *= 2.03
        amp *= 0.5
    }
    return sum
}

export function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

export function linearToSrgb(c) {
    c = Math.min(Math.max(c, 0), 1)
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

export function normalize(v) {
    const l = Math.hypot(v[0], v[1], v[2])
    return [v[0] / l, v[1] / l, v[2] / l]
}

const lin = (rgb) => rgb.map(srgbToLinear)

// The lamp, above and to the near left: shadows fall away to the far right.
export const LIGHT = normalize([-0.45, -0.4, 0.8])

// Beech, steamed pale pink-brown: fine, close rings and the short dark flecks of its rays.
const BEECH = { early: lin([0.89, 0.68, 0.5]), late: lin([0.8, 0.57, 0.4]) }

// Solid beech at (along, across, depth), in squares, a log lying under the board along x.
export function beech(along, across, depth, seed) {
    const warp = fbm(along * 0.4, across * 2, depth * 2, seed, 3) * 0.05
    const a = across + 0.6 * Math.sin(along * 0.25 + seed)
    const b = 2.4 + depth + along * 0.02 + warp
    const r = Math.hypot(a, b)
    const year = r / 0.045 + fbm(r * 3, seed, 1, seed + 2, 2) * 2
    const f = year - Math.floor(year)
    const late = Math.pow(Math.max(0, Math.sin(Math.PI * f)), 6) * 0.42
    const strength = 0.6 + 0.4 * noise3(Math.floor(year), seed, 3, 11)
    // The rays: short flecks along the grain, scattered.
    const fleck = noise3(along * 9, across * 60, depth * 60, seed + 7)
    const rays = fleck > 0.62 ? (fleck - 0.62) * 0.9 : 0
    const pores = fbm(along * 2, across * 90, depth * 90, seed + 3, 2) * 0.05
    const figure = fbm(along * 0.6, across * 4, depth * 4, seed + 5, 3) * 0.08
    const t = Math.min(Math.max(late * strength + pores + rays, 0), 1)
    return BEECH.early.map((e, i) => (e * (1 - t) + BEECH.late[i] * t) * (1 + figure))
}

// The pawns' lacquer and the sticks' near-black stain, with the wood's grain through them: round
// the pawn's upright axis, and along a stick, which lies along x.
export const PAINTS = {
    white: { color: lin([0.93, 0.89, 0.8]), grain: 0.035, shine: 0.07, gloss: 60 },
    orange: { color: lin([0.97, 0.43, 0.09]), grain: 0.06, shine: 0.08, gloss: 60 },
    black: { color: lin([0.14, 0.1, 0.08]), grain: 0.55, shine: 0.1, gloss: 28, along: true }
}

export function paint(name, x, y, z, seed) {
    const p = PAINTS[name]
    const r = p.along ? Math.hypot(y - 0.25, z + 0.35) : Math.hypot(x + 0.4, y - 0.2)
    const year = p.along
        ? r / 0.022 + fbm(x * 0.8, y * 6, z * 6, seed, 2) * 1.5
        : r / 0.03 + fbm(x * 3, y * 3, z * 0.5, seed, 2) * 1.5
    const f = year - Math.floor(year)
    const t = Math.pow(Math.max(0, Math.sin(Math.PI * f)), 6) * p.grain
    return p.color.map((c) => c * (1 - t))
}

// Light falling on a surface of normal `n` seen along `dir`, with `open` of the lamp unshadowed
// and `occlusion` of the room's light reaching it.
export function shade(base, n, dir, open, occlusion, shine = 0.04, gloss = 40) {
    const diffuse = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * open
    const sky = (0.5 + 0.5 * n[2]) * occlusion
    const h = normalize([LIGHT[0] - dir[0], LIGHT[1] - dir[1], LIGHT[2] - dir[2]])
    const sheen =
        Math.pow(Math.max(0, n[0] * h[0] + n[1] * h[1] + n[2] * h[2]), gloss) * shine * open
    const light = 0.3 * sky + 0.1 + 0.75 * diffuse
    return base.map((c) => c * light + sheen)
}

// Seen straight down, shadows are cast by a steeper lamp, as short and sharp as a shadow seen
// from above looks.
export function lampFor(tilt) {
    if (tilt < 1) return LIGHT
    return normalize([LIGHT[0] * 0.45, LIGHT[1] * 0.45, LIGHT[2]])
}

export function viewOf(tilt) {
    const rise = Math.sqrt(1 - tilt * tilt)
    return { tilt, rise, dir: [0, rise, -tilt] }
}

// Where the ray through screen (u, v) comes down through the height `top`, above everything drawn.
export function rayStart(view, u, v, top) {
    const { tilt, rise, dir } = view
    const onPlane = [u, v * tilt, v * rise]
    const t = (onPlane[2] - top) / -dir[2]
    return [onPlane[0] + dir[0] * t, onPlane[1] + dir[1] * t, top]
}

// Marches `sdf` from `p` along `dir` up to `far`; the hit point or undefined. `step` < 1 for a
// distance that overstates (a bound rather than exact).
export function march(sdf, p, dir, far, step = 1, epsilon = 0.0006) {
    let t = 0
    for (let i = 0; i < 400 && t < far; i++) {
        const q = [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t]
        const d = sdf(q)
        if (d < epsilon) return q
        t += Math.max(d * step, epsilon * 0.5)
    }
    return undefined
}

export function normalAt(sdf, p, e = 0.0008) {
    return normalize([
        sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
        sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
        sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])
    ])
}

// How much of the lamp reaches `p`, softened by how close the ray toward it passes to `sdf`.
export function lampOpen(sdf, p, n, sharpness = 12, reach = 2, light = LIGHT) {
    const o = [p[0] + n[0] * 0.002, p[1] + n[1] * 0.002, p[2] + n[2] * 0.002]
    let open = 1
    let t = 0.004
    for (let i = 0; i < 120 && t < reach; i++) {
        const d = sdf([o[0] + light[0] * t, o[1] + light[1] * t, o[2] + light[2] * t])
        if (d < 0.0002) return 0
        open = Math.min(open, (sharpness * d) / t)
        t += Math.min(Math.max(d, 0.003), 0.05)
    }
    open = Math.min(1, Math.max(0, open))
    return open * open * (3 - 2 * open)
}

// The room's light reaching `p`: less in a crease or down a groove.
export function occlusion(sdf, p, n, scale = 0.02, steps = 5) {
    let shut = 0
    let weight = 1
    for (let i = 1; i <= steps; i++) {
        const h = scale * i
        const d = sdf([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])
        shut += weight * Math.max(0, h - d)
        weight *= 0.6
    }
    return Math.max(0, 1 - (shut / scale) * 0.5)
}

export function smin(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.min(a, b) - h * h * k * 0.25
}

export function sdRoundBox(x, y, z, bx, by, bz, r) {
    const qx = Math.abs(x) - bx + r
    const qy = Math.abs(y) - by + r
    const qz = Math.abs(z) - bz + r
    return (
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
        Math.min(Math.max(qx, qy, qz), 0) -
        r
    )
}

// Writes linear colour and coverage, averaged over samples, as straight sRGB with alpha.
export function writePixel(rgba, index, sum, hits, samples) {
    if (hits === 0) return
    const o = index * 4
    rgba[o] = Math.round(linearToSrgb(sum[0] / hits) * 255)
    rgba[o + 1] = Math.round(linearToSrgb(sum[1] / hits) * 255)
    rgba[o + 2] = Math.round(linearToSrgb(sum[2] / hits) * 255)
    rgba[o + 3] = Math.round((hits / samples) * 255)
}
