// Light through glass for the domes' looks: vectors, the sky the glass mirrors, reflection,
// refraction and absorption, and the compositing that lets a look stand over the board's tiles.
// Only the /looks page runs this.
import { CELL, type BoardView, type Box, type Vec3 } from '../view.js'
import { LIGHT } from './light.js'
import { clamp, srgb, type Raster, type Rgb } from './noise.js'
import { groundHeight } from './city.js'

export const SUN_RADIANCE = 900
export const SUN_COS = 0.99975

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const unit = (a: Vec3): Vec3 => times(a, 1 / Math.hypot(a[0], a[1], a[2]))

export function reflect(d: Vec3, n: Vec3): Vec3 {
    return sub(d, times(n, 2 * dot(d, n)))
}

// The ray bent through a surface of normal `n` facing it, from index 1 into `eta`; undefined
// when it is reflected whole.
export function refract(d: Vec3, n: Vec3, eta: number): Vec3 | undefined {
    const cos = -dot(d, n)
    const k = 1 - eta * eta * (1 - cos * cos)
    if (k < 0) return undefined
    return unit(add(times(d, eta), times(n, eta * cos - Math.sqrt(k))))
}

export function fresnel(cos: number, eta: number): number {
    const r0 = ((1 - eta) / (1 + eta)) ** 2
    return r0 + (1 - r0) * (1 - clamp(cos)) ** 5
}

const SKY_ZENITH: Rgb = [0.32, 0.42, 0.62]
const SKY_HORIZON: Rgb = [0.85, 0.88, 0.92]
const SURROUND: Rgb = [0.16, 0.16, 0.17]

// A broad bright patch of sky beside the sun, as a window is in a room: glass shows its curved
// reflection crisply, which a smooth plastic's blurred sheen does not.
const PANE: Vec3 = unit([-0.42, 0.18, 0.89])
const PANE_ACROSS: Vec3 = unit([PANE[1], -PANE[0], 0])
const PANE_UP: Vec3 = [
    PANE_ACROSS[1] * PANE[2] - PANE_ACROSS[2] * PANE[1],
    PANE_ACROSS[2] * PANE[0] - PANE_ACROSS[0] * PANE[2],
    PANE_ACROSS[0] * PANE[1] - PANE_ACROSS[1] * PANE[0]
]

function pane(d: Vec3): number {
    const facing = dot(d, PANE)
    if (facing <= 0) return 0
    const u = Math.abs(dot(d, PANE_ACROSS) / facing)
    const v = Math.abs(dot(d, PANE_UP) / facing)
    const edge = (value: number, half: number) => clamp((half - value) / 0.03)
    return edge(u, 0.36) * edge(v, 0.2) * 5
}

// What the glass mirrors: a bright sky with the sun in it, a darker city round about.
export function environment(d: Vec3): Rgb {
    const toSun = dot(d, LIGHT)
    const sun = toSun > SUN_COS ? SUN_RADIANCE : 0
    const glow = Math.max(0, toSun) ** 40 * 2.5 + pane(d)
    if (d[2] < 0) {
        const fade = clamp(-d[2] * 4)
        return [
            SURROUND[0] + (SKY_HORIZON[0] * 0.3 - SURROUND[0]) * (1 - fade),
            SURROUND[1] + (SKY_HORIZON[1] * 0.3 - SURROUND[1]) * (1 - fade),
            SURROUND[2] + (SKY_HORIZON[2] * 0.3 - SURROUND[2]) * (1 - fade)
        ]
    }
    const t = Math.sqrt(clamp(d[2]))
    return [
        SKY_HORIZON[0] + (SKY_ZENITH[0] - SKY_HORIZON[0]) * t + sun + glow,
        SKY_HORIZON[1] + (SKY_ZENITH[1] - SKY_HORIZON[1]) * t + sun + glow * 0.95,
        SKY_HORIZON[2] + (SKY_ZENITH[2] - SKY_HORIZON[2]) * t + sun + glow * 0.85
    ]
}

export function absorbed(tint: Rgb, length: number, reference: number): Rgb {
    const k = length / reference
    return [tint[0] ** k, tint[1] ** k, tint[2] ** k]
}

export function groundNormal(x: number, y: number): Vec3 {
    const e = 0.0015
    const nx = (groundHeight(x - e, y) - groundHeight(x + e, y)) / (2 * e)
    const ny = (groundHeight(x, y - e) - groundHeight(x, y + e)) / (2 * e)
    return unit([nx, ny, 1])
}

// The ray from the viewer through a point of the screen, about the lot's middle.
export function viewRay(view: BoardView, sx: number, sy: number): { origin: Vec3; d: Vec3 } {
    const x = sx / CELL
    const z = 1
    const y = view.flat ? -sy / CELL : -(sy / CELL + z * view.rise) / view.tilt
    return { origin: [x, y, z], d: [0, view.rise, -view.tilt] }
}

export type Sample = { color: Rgb; plain: Rgb; opaque: boolean }

// Bright highlights roll off rather than clip, so the sun's glint stays round.
export function toneMapped(c: number): number {
    return c < 0.8 ? c : 0.8 + 0.2 * (1 - Math.exp(-(c - 0.8) / 0.2))
}

const SUPERSAMPLE = 4

// The colour and cover that, laid over `under`, shows `over` (both sRGB, 0–1): the least cover
// whose colour still lies in range, so a shadow darkens and a caustic brightens the tiles below.
export function overlay(over: Rgb, under: Rgb): { color: Rgb; alpha: number } {
    let alpha = 0
    for (let c = 0; c < 3; c++) {
        const t = over[c]
        const b = under[c]
        if (t < b - 1e-4) alpha = Math.max(alpha, 1 - t / b)
        else if (t > b + 1e-4) alpha = Math.max(alpha, (t - b) / (1 - b))
    }
    alpha = clamp(alpha)
    if (alpha < 1e-3) return { color: [0, 0, 0], alpha: 0 }
    const channel = (c: number) => clamp((over[c] - (1 - alpha) * under[c]) / alpha)
    return { color: [channel(0), channel(1), channel(2)], alpha }
}

// A look over a box of the screen about the lot's middle, `pixels` to a board unit: where a
// sample meets the piece it is drawn whole; elsewhere, the paving as the piece leaves it lit is
// laid over the paving as the board draws it, so a shadow darkens and a caustic brightens the
// board's own tiles.
export function composeRaster(
    box: Box,
    pixels: number,
    sample: (sx: number, sy: number) => Sample
): Raster {
    const width = Math.ceil(box.width * pixels)
    const height = Math.ceil(box.height * pixels)
    const rgba = new Uint8ClampedArray(width * height * 4)
    const encode = (c: Rgb): Rgb => [
        srgb(toneMapped(c[0])),
        srgb(toneMapped(c[1])),
        srgb(toneMapped(c[2]))
    ]
    const samples = SUPERSAMPLE * SUPERSAMPLE
    for (let j = 0; j < height; j++) {
        for (let i = 0; i < width; i++) {
            const piece: Rgb = [0, 0, 0]
            const lit: Rgb = [0, 0, 0]
            const plain: Rgb = [0, 0, 0]
            let pieces = 0
            for (let sj = 0; sj < SUPERSAMPLE; sj++) {
                for (let si = 0; si < SUPERSAMPLE; si++) {
                    const sx = box.x + (i + (si + 0.5) / SUPERSAMPLE) / pixels
                    const sy = box.y + (j + (sj + 0.5) / SUPERSAMPLE) / pixels
                    const s = sample(sx, sy)
                    const shown = encode(s.color)
                    const target = s.opaque ? piece : lit
                    for (let c = 0; c < 3; c++) target[c] += shown[c]
                    const under = encode(s.plain)
                    for (let c = 0; c < 3; c++) plain[c] += under[c]
                    if (s.opaque) pieces++
                }
            }
            const cover = pieces / samples
            const groundSamples = samples - pieces
            const shownGround: Rgb = groundSamples
                ? [lit[0] / groundSamples, lit[1] / groundSamples, lit[2] / groundSamples]
                : [0, 0, 0]
            const under: Rgb = [plain[0] / samples, plain[1] / samples, plain[2] / samples]
            const film = groundSamples
                ? overlay(shownGround, under)
                : { color: shownGround, alpha: 0 }
            const pieceColor: Rgb = pieces
                ? [piece[0] / pieces, piece[1] / pieces, piece[2] / pieces]
                : [0, 0, 0]
            const alpha = cover + (1 - cover) * film.alpha
            if (alpha <= 0) continue
            const at = (j * width + i) * 4
            for (let c = 0; c < 3; c++) {
                const value =
                    (cover * pieceColor[c] + (1 - cover) * film.alpha * film.color[c]) / alpha
                rgba[at + c] = Math.round(clamp(value) * 255)
            }
            rgba[at + 3] = Math.round(clamp(alpha) * 255)
        }
    }
    return { width, height, rgba, anchorX: -box.x * pixels, anchorY: -box.y * pixels }
}

export function domeBox(view: BoardView, top: number): Box {
    const upper = view.local([0, 0.36, top + 0.03]).y
    const lower = view.local([0, -0.7, 0]).y
    return { x: -0.45 * CELL, y: upper, width: 1.2 * CELL, height: lower - upper }
}
