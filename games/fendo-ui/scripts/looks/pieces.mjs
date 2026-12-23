// The pieces, ray traced: turned pawns, lacquered cream or orange, and black sticks. Each is
// rendered on its own, anchored at the middle of its foot on the tiles' top (a stick at the
// middle of its groove's line), with its shadow on the tiles as a separate image so a piece can
// lift off it. See dimensions.mjs for the measures and light.mjs for the view.
import { DIMENSIONS } from './dimensions.mjs'
import { grooveCut } from './board.mjs'
import {
    lampFor,
    lampOpen,
    march,
    normalAt,
    occlusion,
    paint,
    PAINTS,
    rayStart,
    sdRoundBox,
    shade,
    smin,
    viewOf,
    writePixel
} from './light.mjs'

const { pawn, stick, grooveDepth } = DIMENSIONS

// A capped cone round the z axis from radius r1 at z = 0 to r2 at z = h (Inigo Quilez).
function sdCappedCone(r, z, h, r1, r2) {
    const qz = z - h / 2
    const hh = h / 2
    const k1r = r2
    const k1z = hh
    const k2r = r2 - r1
    const k2z = 2 * hh
    const car = r - Math.min(r, qz < 0 ? r1 : r2)
    const caz = Math.abs(qz) - hh
    const dot2 = k2r * k2r + k2z * k2z
    const t = Math.min(Math.max(((k1r - r) * k2r + (k1z - qz) * k2z) / dot2, 0), 1)
    const cbr = r - k1r + k2r * t
    const cbz = qz - k1z + k2z * t
    const s = cbr < 0 && caz < 0 ? -1 : 1
    return s * Math.sqrt(Math.min(car * car + caz * caz, cbr * cbr + cbz * cbz))
}

// A rounded disc round the z axis from z = 0 to h, its edges rounded by e.
function sdDisc(r, z, radius, h, e) {
    const dr = r - radius + e
    const dz = Math.abs(z - h / 2) - h / 2 + e
    return Math.min(Math.max(dr, dz), 0) + Math.hypot(Math.max(dr, 0), Math.max(dz, 0)) - e
}

// The pawn, from the photographs: a broad foot with a rounded edge, a body tapering up from it,
// and a ball on top, all turned from one piece.
const FOOT = { radius: pawn.foot, height: 0.07, round: 0.025 }
const BODY = { from: 0.05, to: 0.66, bottom: 0.2, top: 0.085 }
const HEAD = { radius: 0.13, at: pawn.height - 0.13 }

export function pawnSdf([x, y, z]) {
    const r = Math.hypot(x, y)
    const foot = sdDisc(r, z, FOOT.radius, FOOT.height, FOOT.round)
    const body = sdCappedCone(r, z - BODY.from, BODY.to - BODY.from, BODY.bottom, BODY.top) - 0.004
    const head = Math.hypot(r, z - HEAD.at) - HEAD.radius
    return smin(smin(foot, body, 0.05), head, 0.045)
}

// A stick lying along x in its groove, its foot on the groove's floor.
const STICK_MIDDLE = -grooveDepth + stick.height / 2

export function stickSdf([x, y, z]) {
    return sdRoundBox(
        x,
        y,
        z - STICK_MIDDLE,
        stick.length / 2,
        stick.width / 2,
        stick.height / 2,
        stick.round
    )
}

// The tiles round a stick's groove, in the stick's own frame: the groove it lies in and the two it
// meets at its ends. They hide the stick's foot below the tiles' tops, and shade it.
function stickSurroundSdf([x, y, z]) {
    const cut = Math.min(grooveCut(y, z), grooveCut(x - 0.5, z), grooveCut(x + 0.5, z))
    return Math.max(z, -cut)
}

export const PIECES = {
    pawn: { sdf: pawnSdf, reach: pawn.foot + 0.02, top: pawn.height + 0.01, bottom: 0 },
    stick: {
        sdf: stickSdf,
        reachX: stick.length / 2 + 0.01,
        reachY: stick.width / 2 + 0.01,
        top: STICK_MIDDLE + stick.height / 2 + 0.01,
        bottom: -grooveDepth,
        surround: stickSurroundSdf
    }
}

// Renders a piece in a paint, turned `quarter` quarter turns about z (a stick lies across the
// screen at 0, up it at 1). Returns the image with its anchor: the pixel of the piece's origin.
export function renderPiece(kind, paintName, { tilt, scale, quarter = 0, samples = 3, seed = 1 }) {
    const piece = PIECES[kind]
    const view = viewOf(tilt)
    const turn = quarter % 2 === 1
    const local = ([x, y, z]) => (turn ? [y, -x, z] : [x, y, z])
    const own = (p) => piece.sdf(local(p))
    const surround = piece.surround ? (p) => piece.surround(local(p)) : undefined
    const sdf = surround ? (p) => Math.min(own(p), surround(p)) : own
    const reachX = kind === 'pawn' ? piece.reach : turn ? piece.reachY : piece.reachX
    const reachY = kind === 'pawn' ? piece.reach : turn ? piece.reachX : piece.reachY
    const pad = 0.02
    const minU = -reachX - pad
    const maxU = reachX + pad
    const minV = -reachY * tilt + piece.bottom * view.rise - pad
    const maxV = reachY * tilt + piece.top * view.rise + pad
    const width = Math.ceil((maxU - minU) * scale)
    const height = Math.ceil((maxV - minV) * scale)
    const rgba = new Uint8ClampedArray(width * height * 4)
    const far = (piece.top - piece.bottom + 2 * reachY) / Math.max(tilt, 0.3) + 0.2
    const { shine, gloss } = PAINTS[paintName]
    for (let py = 0; py < height; py++) {
        for (let px = 0; px < width; px++) {
            const sum = [0, 0, 0]
            let hits = 0
            for (let sy = 0; sy < samples; sy++) {
                for (let sx = 0; sx < samples; sx++) {
                    const u = minU + (px + (sx + 0.5) / samples) / scale
                    const v = maxV - (py + (sy + 0.5) / samples) / scale
                    const start = rayStart(view, u, v, piece.top + 0.02)
                    const hit = march(sdf, start, view.dir, far, 0.9, 0.0002)
                    if (hit === undefined || hit[2] < piece.bottom - 0.001) continue
                    // The tiles round it hide what they cover: nothing of theirs is drawn.
                    if (surround && own(hit) > surround(hit)) continue
                    const n = normalAt(sdf, hit, 0.0004)
                    const q = local(hit)
                    const base = paint(paintName, q[0], q[1], q[2], seed)
                    const open = lampOpen(sdf, hit, n, 16, 1.2)
                    const room = occlusion(sdf, hit, n, 0.012)
                    // The tiles round the piece's foot keep the room's light off its lowest part.
                    const ground = Math.min(1, 0.55 + Math.max(0, hit[2]) * 6)
                    const lit = shade(base, n, view.dir, open, room * ground, shine, gloss)
                    for (let c = 0; c < 3; c++) sum[c] += lit[c]
                    hits += 1
                }
            }
            writePixel(rgba, py * width + px, sum, hits, samples * samples)
        }
    }
    return {
        width,
        height,
        rgba,
        anchorX: Math.round(-minU * scale),
        anchorY: Math.round(maxV * scale)
    }
}

// The piece's shadow on the tiles' top, cast away from the lamp: soft at its edges, softer the
// higher the part that casts it, darkest at the foot. A stick's lies in its groove, so its
// shadow on the tiles is the part beside it.
const SHADOW = { color: [0x24, 0x14, 0x08], strength: 0.62, sharpness: 9 }

export function renderShadow(kind, { tilt, scale, quarter = 0, samples = 2 }) {
    const piece = PIECES[kind]
    const turn = quarter % 2 === 1
    const local = ([x, y, z]) => (turn ? [y, -x, z] : [x, y, z])
    const sdf = (p) => piece.sdf(local(p))
    const reachX = kind === 'pawn' ? piece.reach : turn ? piece.reachY : piece.reachX
    const reachY = kind === 'pawn' ? piece.reach : turn ? piece.reachX : piece.reachY
    // The lamp leans to the near left, so the shadow reaches to the far right.
    const lamp = lampFor(tilt)
    const lean = piece.top / lamp[2]
    const minX = -reachX - 0.06
    const maxX = reachX + Math.max(0, -lamp[0] * lean) + 0.08
    const minY = -reachY - 0.06
    const maxY = reachY + Math.max(0, -lamp[1] * lean) + 0.08
    const width = Math.ceil((maxX - minX) * scale)
    const height = Math.ceil((maxY - minY) * tilt * scale)
    const rgba = new Uint8ClampedArray(width * height * 4)
    const darkness = (x, y) => {
        const p = [x, y, 0.002]
        const inside = sdf(p)
        if (inside < 0) return kind === 'stick' ? 0 : 1
        const open = lampOpen(sdf, p, [0, 0, 1], SHADOW.sharpness, lean + 0.2, lamp)
        const contact = 0.45 * Math.exp(-inside / 0.02)
        return 1 - open * (1 - contact)
    }
    for (let py = 0; py < height; py++) {
        for (let px = 0; px < width; px++) {
            let sum = 0
            for (let sy = 0; sy < samples; sy++) {
                for (let sx = 0; sx < samples; sx++) {
                    const x = minX + (px + (sx + 0.5) / samples) / scale
                    const y = maxY - (py + (sy + 0.5) / samples) / (scale * tilt)
                    sum += darkness(x, y)
                }
            }
            const o = (py * width + px) * 4
            rgba[o] = SHADOW.color[0]
            rgba[o + 1] = SHADOW.color[1]
            rgba[o + 2] = SHADOW.color[2]
            rgba[o + 3] = Math.round((SHADOW.strength * sum * 255) / (samples * samples))
        }
    }
    return {
        width,
        height,
        rgba,
        anchorX: Math.round(-minX * scale),
        anchorY: Math.round(maxY * tilt * scale)
    }
}
