// The beech board, ray traced: one slab, its top milled into raised square tiles by grooves
// between them and round the field, each tile's top edge rounded, the frame's outer edge too.
// Its shadow falls on the table it stands on. See dimensions.mjs for the measures and light.mjs
// for the view.
import { DIMENSIONS, RIM } from './dimensions.mjs'
import {
    beech,
    lampFor,
    lampOpen,
    march,
    normalAt,
    occlusion,
    rayStart,
    sdRoundBox,
    shade,
    srgbToLinear,
    viewOf,
    writePixel
} from './light.mjs'

const { groove, grooveDepth, tileRound, frameRound, depth } = DIMENSIONS
// How far round the board the image reaches over the table, for its shadow.
const SHADOW_ROOM = 0.32
const SHADOW_COLOR = [0x2a, 0x17, 0x0b]
const SHADOW_STRENGTH = 0.72

// A groove's cross-section, `dx` across it and `z` up: its walls straight down from the tiles'
// rounded edges to a flat floor. Negative inside.
export function grooveCut(dx, z) {
    // The tile beside it, as the quadrant past its edge's centre of rounding, grown by the radius.
    const a = groove / 2 + tileRound - Math.abs(dx)
    const b = z + tileRound
    const tile =
        Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - tileRound
    return Math.max(-tile, -grooveDepth - z)
}

function grooves(size, x, y, z) {
    const gx = Math.min(Math.max(Math.round(x), 0), size)
    const gy = Math.min(Math.max(Math.round(y), 0), size)
    const reach = (along) => Math.max(-groove / 2 - along, along - (size + groove / 2))
    const columns = Math.max(grooveCut(x - gx, z), reach(y))
    const rows = Math.max(grooveCut(y - gy, z), reach(x))
    return Math.min(columns, rows)
}

export function boardSdf(size) {
    const half = size / 2
    const extent = half + RIM
    return ([x, y, z]) => {
        const slab = sdRoundBox(
            x - half,
            y - half,
            z + depth / 2,
            extent,
            extent,
            depth / 2,
            frameRound
        )
        return Math.max(slab, -grooves(size, x, y, z))
    }
}

// Where the board's image lies on screen, in squares, from the screen point of the board's
// centre on its tiles' tops: its top left corner and its size.
export function boardBox(size, tilt) {
    const { rise } = viewOf(tilt)
    const reach = size / 2 + RIM + SHADOW_ROOM
    return {
        x: -reach,
        y: -reach * tilt,
        width: 2 * reach,
        height: 2 * reach * tilt + depth * rise
    }
}

// Renders the rows [from, to) of the board's image (all rows when `rows` is left out), `scale`
// pixels to a square, `samples` × `samples` rays to a pixel.
export function renderBoard(size, { tilt, scale, rows, samples = 2 }) {
    const view = viewOf(tilt)
    const box = boardBox(size, tilt)
    const width = Math.ceil(box.width * scale)
    const height = Math.ceil(box.height * scale)
    const [from, to] = rows ?? [0, height]
    const rgba = new Uint8ClampedArray(width * (to - from) * 4)
    const sdf = boardSdf(size)
    const half = size / 2
    const centreV = half * tilt
    const shadowColor = SHADOW_COLOR.map((c) => srgbToLinear(c / 255))
    for (let py = from; py < to; py++) {
        for (let px = 0; px < width; px++) {
            // Premultiplied: each ray adds its colour times its cover, the board's 1, the
            // table shadow's its darkness.
            const sum = [0, 0, 0]
            let cover = 0
            for (let sy = 0; sy < samples; sy++) {
                for (let sx = 0; sx < samples; sx++) {
                    const u = half + box.x + (px + (sx + 0.5) / samples) / scale
                    const v = centreV - box.y - (py + (sy + 0.5) / samples) / scale
                    const start = rayStart(view, u, v, 0.05)
                    const hit = march(sdf, start, view.dir, (0.1 + depth) / tilt + 0.2, 0.7)
                    if (hit === undefined) {
                        const dark = tableShadow(sdf, view, start, lampFor(tilt)) * SHADOW_STRENGTH
                        for (let c = 0; c < 3; c++) sum[c] += shadowColor[c] * dark
                        cover += dark
                        continue
                    }
                    const n = normalAt(sdf, hit)
                    const wood = beech(hit[0], hit[1], hit[2], 3)
                    const open = lampOpen(sdf, hit, n, 14, 0.6)
                    const room = occlusion(sdf, hit, n, 0.025)
                    const lit = shade(wood, n, view.dir, open, room, 0.035, 30)
                    for (let c = 0; c < 3; c++) sum[c] += lit[c]
                    cover += 1
                }
            }
            if (cover <= 0.002) continue
            writePixel(rgba, (py - from) * width + px, sum, cover, samples * samples)
        }
    }
    return { width, height, rgba, rowStart: from }
}

// How dark the table is where the ray meets it: the board's soft shadow cast away from the lamp,
// and a contact shadow close round its foot.
function tableShadow(sdf, view, start, lamp) {
    const t = (start[2] + depth) / -view.dir[2]
    const p = [start[0] + view.dir[0] * t, start[1] + view.dir[1] * t, -depth]
    const open = lampOpen(sdf, p, [0, 0, 1], 8, 1.2, lamp)
    const foot = Math.max(0, sdf([p[0], p[1], -depth + 0.01]))
    const contact = 0.5 * Math.exp(-foot / 0.025)
    return 1 - open * (1 - contact)
}
