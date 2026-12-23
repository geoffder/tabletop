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
    shade,
    viewOf,
    writePixel
} from './light.mjs'

const { pawn, stick, grooveDepth } = DIMENSIONS

// The signed distance to a closed polygon in the plane (Inigo Quilez), negative inside.
function sdPolygon(px, py, points) {
    let d = Infinity
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[j]
        const ex = bx - ax
        const ey = by - ay
        const wx = px - ax
        const wy = py - ay
        const t = Math.min(Math.max((wx * ex + wy * ey) / (ex * ex + ey * ey), 0), 1)
        d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t))
        if (ay > py !== by > py && px < ax + ((py - ay) * ex) / ey) inside = !inside
    }
    return inside ? -d : d
}

// The pawn, from photographs of the wooden edition: a broad foot flaring up into a waist, under a
// pointed cap whose brim overhangs it, all turned from one piece. Its profile, radius against
// height, is drawn `SOFT` inside the turned outline, and the outline grown by it, so every edge is
// a little rounded.
const SOFT = 0.008
const H = pawn.height - SOFT
const WAIST = { radius: 0.142, at: 0.53 }
const BRIM = { radius: 0.228, under: 0.545, edge: 0.575 }

const PAWN_SIDE = (() => {
    const foot = pawn.foot - SOFT
    const side = [
        [foot - 0.015, 0],
        [foot, 0.015]
    ]
    // The foot's side curves in as it rises, flaring at the bottom.
    for (let i = 1; i <= 10; i++) {
        const t = i / 10
        side.push([
            WAIST.radius + (foot - WAIST.radius) * Math.pow(1 - t, 1.25),
            0.015 + t * (WAIST.at - 0.015)
        ])
    }
    side.push([BRIM.radius - 0.012, BRIM.under], [BRIM.radius, BRIM.under + 0.012])
    side.push([BRIM.radius, BRIM.edge])
    // The cap's cone, met by a small ball at the point.
    const tip = 0.03
    const slope = Math.atan2(H - BRIM.edge, BRIM.radius)
    const centre = H - tip / Math.cos(slope)
    for (let i = 0; i <= 6; i++) {
        const a = Math.PI / 2 - slope + (slope * i) / 6
        side.push([tip * Math.cos(a), centre + tip * Math.sin(a)])
    }
    return side
})()
// Both sides of the turned outline, so the axis is no edge of it.
const PAWN_OUTLINE = [...PAWN_SIDE, ...PAWN_SIDE.map(([r, z]) => [-r, z]).reverse()]

export function pawnSdf([x, y, z]) {
    return sdPolygon(Math.hypot(x, y), z, PAWN_OUTLINE) - SOFT
}

// A stick lying along x, a dowel resting in its groove, its ends' edges rounded.
export function stickSdf([x, y, z]) {
    const dr = Math.hypot(y, z - stick.axis) - stick.radius + stick.round
    const dx = Math.abs(x) - stick.length / 2 + stick.round
    return (
        Math.min(Math.max(dr, dx), 0) + Math.hypot(Math.max(dr, 0), Math.max(dx, 0)) - stick.round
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
        reachY: stick.radius + 0.01,
        top: stick.axis + stick.radius + 0.01,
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
