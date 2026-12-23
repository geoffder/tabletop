// Ray-traced sticks for Minoa: square painted-wood sticks and wedges, or smooth stones.
// Units are board units (SPACING 60). Plane coordinates as in src/lib/board/geometry.ts: x across,
// y towards the viewer, z up. On screen a point lands at x, y * tilt - z * rise, rise being
// sqrt(1 - tilt²).

const SPACING = 60

// As STICK and WEDGE in src/lib/board/geometry.ts.
export const STICK = { length: SPACING * 0.8, width: SPACING * 0.14, height: SPACING * 0.14 }
export const WEDGE = {
    inner: -SPACING * 0.05,
    outer: SPACING * 0.19,
    height: SPACING * 0.12,
    trim: SPACING * 0.1
}
// As STONE in src/lib/board/geometry.ts: a long pebble lying on the line, clear of the posts.
export const STONE = { length: SPACING * 0.7, width: SPACING * 0.2, height: SPACING * 0.11 }

// As WALL, HUB and GATE in src/lib/board/geometry.ts: the walls-and-water design. Every post is a
// hexagonal hub, flat towards each of its lines, and every wall the same block fitting between
// two hubs. A gate is a wall in its player's colour with a channel across its top that lets the
// water in.
export const HUB = { apothem: SPACING * 0.13, height: SPACING * 0.15, crown: SPACING * 0.05 }
export const WALL = {
    length: SPACING - HUB.apothem * 2,
    width: SPACING * 0.15,
    height: SPACING * 0.15
}
export const GATE = { channel: SPACING * 0.13, depth: SPACING * 0.07 }

// The lamp: high, to the left and toward the viewer, as in Volo.
export const LIGHT = normalize([-0.5, 0.38, 0.78])
const LAMP_DISTANCE = 140

// Each colour's paint, sRGB 0–1: as STICK_COLORS in src/lib/board/sticks.ts.
export const COLORS = {
    black: hex('#2f3036'),
    red: hex('#d83a2c'),
    blue: hex('#2e6cd1'),
    yellow: hex('#f1c21b'),
    green: hex('#2e9e4b'),
    // The hubs, moulded with the board.
    hub: hex('#dedad0'),
    // Stone: dark basalt walls, and hubs of travertine, limestone or marble.
    basalt: hex('#4a4a4f'),
    travertine: hex('#cdbb9c'),
    limestone: hex('#ece2cc'),
    marble: hex('#f2efe9')
}

// How each finish takes the light: satin paint over wood, or polished stone.
export const FINISHES = {
    wood: { shine: 0.035, shineExp: 40, sheen: 0.05, sheenExp: 6, grain: 0.05, fill: 0.4 },
    stone: { shine: 0.12, shineExp: 90, sheen: 0.05, sheenExp: 10, grain: 0, fill: 0.45 },
    // Dressed stone: matt, mottled and flecked, its faces a little uneven and its edges worn.
    hewn: {
        shine: 0.015,
        shineExp: 16,
        sheen: 0.03,
        sheenExp: 4,
        grain: 0,
        fill: 0.4,
        mottle: 0.2,
        fleck: 0.3,
        bump: 0.07,
        rough: 0.16
    }
}

// Smooth value noise in three dimensions, 0 to 1.
function hash(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
export function noise(x, y, z) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const zi = Math.floor(z)
    const fade = (t) => t * t * (3 - 2 * t)
    const u = fade(x - xi)
    const v = fade(y - yi)
    const w = fade(z - zi)
    const lerp = (a, b, t) => a + (b - a) * t
    const corner = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz)
    return lerp(
        lerp(
            lerp(corner(0, 0, 0), corner(1, 0, 0), u),
            lerp(corner(0, 1, 0), corner(1, 1, 0), u),
            v
        ),
        lerp(
            lerp(corner(0, 0, 1), corner(1, 0, 1), u),
            lerp(corner(0, 1, 1), corner(1, 1, 1), u),
            v
        ),
        w
    )
}
// Noise over several scales, 0 to 1.
function fbm(x, y, z) {
    return (
        noise(x, y, z) * 0.5 +
        noise(x * 2.03 + 17, y * 2.03, z * 2.03) * 0.3 +
        noise(x * 4.1, y * 4.1 + 31, z * 4.1) * 0.2
    )
}

function hex(value) {
    const n = Number.parseInt(value.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255)
}
export function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}
export function linearToSrgb(c) {
    c = Math.min(Math.max(c, 0), 1)
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}
function normalize(v) {
    const l = Math.hypot(v[0], v[1], v[2])
    return [v[0] / l, v[1] / l, v[2] / l]
}

// A plan (2D signed distance) stood up `height` from the board, its top and bottom edges rounded
// by `edge`.
function extrude(plan, z, height, edge) {
    const d2 = plan + edge
    const hz = Math.abs(z - height / 2) - height / 2 + edge
    return Math.min(Math.max(d2, hz), 0) + Math.hypot(Math.max(d2, 0), Math.max(hz, 0)) - edge
}

// A box round the origin, its long side along x, every edge rounded by `edge`.
function roundBox(x, y, z, size, edge) {
    const q = [
        Math.abs(x) - size.length / 2 + edge,
        Math.abs(y) - size.width / 2 + edge,
        Math.abs(z - size.height / 2) - size.height / 2 + edge
    ]
    const outside = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0))
    return outside + Math.min(Math.max(q[0], q[1], q[2]), 0) - edge
}

// The signed distance to a convex polygon, its points clockwise or anticlockwise.
function polygonDistance(points, x, y) {
    let best = Infinity
    let inside = true
    const turn = Math.sign(cross(points))
    for (let i = 0; i < points.length; i++) {
        const a = points[i]
        const b = points[(i + 1) % points.length]
        const ex = b.x - a.x
        const ey = b.y - a.y
        const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey)))
        best = Math.min(best, Math.hypot(x - a.x - ex * t, y - a.y - ey * t))
        if (turn * (ex * (y - a.y) - ey * (x - a.x)) < 0) inside = false
    }
    return inside ? -best : best
}
function cross(points) {
    let sum = 0
    points.forEach((p, i) => {
        const q = points[(i + 1) % points.length]
        sum += p.x * q.y - q.x * p.y
    })
    return sum
}

// The coloured piece's plan with its outward side along +x and the line along y, its corners'
// average at the origin: as wedgePlan in src/lib/board/sticks.ts.
export function wedgePoints() {
    const a = { x: 0, y: -SPACING / 2 }
    const b = { x: 0, y: SPACING / 2 }
    const along = { x: 0, y: 1 }
    const out = { x: 1, y: 0 }
    const slope = 1 / Math.tan(Math.PI / 3)
    const point = (from, sign, depth) => {
        const inward = WEDGE.trim + (depth - WEDGE.inner) * slope
        return {
            x: from.x + along.x * sign * inward + out.x * depth,
            y: from.y + along.y * sign * inward + out.y * depth
        }
    }
    const points = [
        point(a, 1, WEDGE.inner),
        point(b, -1, WEDGE.inner),
        point(b, -1, WEDGE.outer),
        point(a, 1, WEDGE.outer)
    ]
    const cx = points.reduce((s, p) => s + p.x, 0) / points.length
    const cy = points.reduce((s, p) => s + p.y, 0) / points.length
    return points.map((p) => ({ x: p.x - cx, y: p.y - cy }))
}

// A stadium in plan, its long side along x.
function stadium(x, y, length, width) {
    const r = width / 2
    const half = length / 2 - r
    return Math.hypot(Math.max(Math.abs(x) - half, 0), y) - r
}

// The hub's plan round its post: a hexagon flat towards each of the six lines.
export function hubPoints() {
    const radius = HUB.apothem / Math.cos(Math.PI / 6)
    return Array.from({ length: 6 }, (_, corner) => {
        const angle = (Math.PI / 3) * corner + Math.PI / 6
        return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
    })
}

// The larger of two distances, blended over `k` so the edge where they meet is rounded.
function smoothMax(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.max(a, b) + (h * h * k) / 4
}

// Distance to a U-shaped channel across y, open at the top, its round floor `floor` above the
// board: a slot in x and z.
function channel(x, z, width, floor) {
    const radius = width / 2
    const centre = floor + radius
    const dz = Math.max(centre - z, 0)
    return Math.hypot(x, dz) - radius
}

// Each shape at angle 0: its solid, how far it reaches from its middle, its height, and the
// direction (in plan, unrotated) its grain runs.
export const SHAPES = {
    stick: {
        reach: STICK.length / 2 + 1,
        height: STICK.height,
        sdf: (x, y, z) => roundBox(x, y, z, STICK, 0.9)
    },
    wedge: (() => {
        const points = wedgePoints()
        return {
            reach: Math.max(...points.map((p) => Math.hypot(p.x, p.y))) + 1,
            height: WEDGE.height,
            sdf: (x, y, z) => extrude(polygonDistance(points, x, y), z, WEDGE.height, 0.9),
            // Its grain runs along the line.
            grainAlongY: true
        }
    })(),
    wall: {
        reach: WALL.length / 2 + 1,
        height: WALL.height,
        sdf: (x, y, z) => roundBox(x, y, z, WALL, 1.1)
    },
    gate: {
        reach: WALL.length / 2 + 1,
        height: WALL.height,
        // The channel cut out of the block, its lips rounded a little.
        sdf: (x, y, z) =>
            smoothMax(
                roundBox(x, y, z, WALL, 1.1),
                -channel(x, z, GATE.channel, WALL.height - GATE.depth),
                1.2
            )
    },
    // A wall-high block with a narrow notch at its top: the water can stand nearly as high as the
    // walls.
    gateWeir: {
        reach: WALL.length / 2 + 1,
        height: WALL.height,
        sdf: (x, y, z) =>
            smoothMax(
                roundBox(x, y, z, WALL, 1.1),
                -channel(x, z, SPACING * 0.08, WALL.height * 0.72),
                0.9
            )
    },
    // A wall-high block with an arched culvert through its foot.
    gateCulvert: {
        reach: WALL.length / 2 + 1,
        height: WALL.height,
        sdf: (x, y, z) => {
            const radius = SPACING * 0.07
            const spring = WALL.height * 0.62 - radius
            const arch = Math.hypot(x, Math.max(z - spring, 0)) - radius
            return smoothMax(roundBox(x, y, z, WALL, 1.1), -Math.max(arch, -z - 1), 0.8)
        }
    },
    // A wall-high block with a spout reaching in from its top, its line along y and the board's
    // outside towards +x.
    gateSpout: {
        reach: WALL.length / 2 + 1,
        height: WALL.height,
        grainAlongY: true,
        sdf: (x, y, z) => {
            const body = roundBox(y, x, z, WALL, 1.1)
            const radius = SPACING * 0.045
            const level = WALL.height * 0.72
            // The pipe runs inward from inside the block, tipped a little down.
            const along = Math.min(Math.max(-x, 0), WALL.width / 2 + SPACING * 0.05)
            const drop = along * 0.25
            const pipe = Math.hypot(x + along, y, z - level + drop) - radius
            const bore = Math.hypot(y, z - level + drop) - radius * 0.55
            const spout = Math.max(pipe, x < -WALL.width / 2 ? -bore : -Infinity)
            return Math.min(body, spout)
        }
    },
    hub: (() => {
        const points = hubPoints()
        return {
            reach: HUB.apothem / Math.cos(Math.PI / 6) + 1,
            height: HUB.height,
            sdf: (x, y, z) => extrude(polygonDistance(points, x, y), z, HUB.height, 1.1)
        }
    })(),
    // A hub as high as the walls, so they close against its faces, with a smaller hexagon stood
    // on it.
    hubCap: (() => {
        const points = hubPoints()
        const cap = points.map((p) => ({ x: p.x * 0.66, y: p.y * 0.66 }))
        return {
            reach: HUB.apothem / Math.cos(Math.PI / 6) + 1,
            height: HUB.height + HUB.crown,
            sdf: (x, y, z) =>
                Math.min(
                    extrude(polygonDistance(points, x, y), z, HUB.height, 1.1),
                    extrude(polygonDistance(cap, x, y), z, HUB.height + HUB.crown, 0.9)
                )
        }
    })(),
    // A hub with a low dome on it.
    hubDome: (() => {
        const points = hubPoints()
        const base = HUB.apothem * 0.86
        const rise = HUB.crown * 1.2
        const radius = (base * base + rise * rise) / (2 * rise)
        const centre = HUB.height + rise - radius
        return {
            reach: HUB.apothem / Math.cos(Math.PI / 6) + 1,
            height: HUB.height + rise,
            sdf: (x, y, z) =>
                Math.min(
                    extrude(polygonDistance(points, x, y), z, HUB.height, 1.1),
                    Math.max(Math.hypot(x, y, z - centre) - radius, HUB.height - 0.6 - z)
                )
        }
    })(),
    // A hub cut to a flat-topped point: its top bevelled in to a smaller hexagon, as a capital.
    hubFacet: (() => {
        const points = hubPoints()
        const top = HUB.height + HUB.crown
        // Up from the hub's edge at the walls' height to the top, half way in.
        const slope = HUB.crown / (HUB.apothem * 0.5)
        const norm = Math.hypot(1, slope)
        const across = (x, y) =>
            Math.max(
                ...[0, 1, 2, 3, 4, 5].map((k) => {
                    const a = (Math.PI / 3) * k
                    return x * Math.cos(a) + y * Math.sin(a)
                })
            )
        return {
            reach: HUB.apothem / Math.cos(Math.PI / 6) + 1,
            height: top,
            sdf: (x, y, z) =>
                Math.max(
                    extrude(polygonDistance(points, x, y), z, top, 1.1),
                    (z - HUB.height - (HUB.apothem - across(x, y)) * slope) / norm
                )
        }
    })(),
    stone: {
        reach: STONE.length / 2 + 1,
        height: STONE.height,
        // Swelling at its middle and tapering to its ends, its edges rounded off over most of
        // its height, as a river pebble.
        sdf: (x, y, z) => {
            const t = Math.min(1, Math.abs(x) / (STONE.length / 2))
            const swell = 1 - 0.18 * t * t
            const plan = stadium(x, y / swell, STONE.length, STONE.width) * swell
            const height = STONE.height * (1 - 0.25 * t * t)
            return extrude(plan, z, height, height * 0.48)
        }
    }
}

// The solid turned `angle` degrees on the plane, from x towards y.
function turned(shape, angle) {
    const a = (angle * Math.PI) / 180
    const c = Math.cos(a)
    const s = Math.sin(a)
    // Plane to the shape's own axes.
    return (x, y) => [x * c + y * s, -x * s + y * c]
}

// A soft wood grain under the paint: long streaks along the grain, a little wavy.
function grain(along, across) {
    const wave = Math.sin(along * 0.09 + 1.7) * 1.4 + Math.sin(along * 0.23) * 0.5
    const rings =
        Math.sin((across + wave) * 2.1) * 0.6 + Math.sin((across + wave * 0.6) * 5.3) * 0.4
    return rings
}

// One piece. Options: tilt, scale (px per unit), shape, angle (degrees on the plane), finish,
// supersample. Returns { width, height, anchorX, anchorY, rgba }, the anchor being the screen
// position of the piece's middle on the board.
export function renderPiece(colorName, opts) {
    const { tilt, scale, shape: shapeName, angle, finish: finishName, supersample = 3 } = opts
    const finish = FINISHES[finishName]
    const base = COLORS[colorName].map(srgbToLinear)
    const rise = Math.sqrt(1 - tilt * tilt)
    const shape = SHAPES[shapeName]
    const toShape = turned(shape, angle)
    const local = (p) => {
        const [x, y] = toShape(p[0], p[1])
        return [x, y, p[2]]
    }
    const rough = finish.rough ?? 0
    const sdf = (p) => {
        const [x, y, z] = local(p)
        const solid = shape.sdf(x, y, z)
        // A dressed stone's faces dip and swell a little.
        if (rough === 0 || solid > 1) return solid
        return solid + rough * (fbm(x * 0.45, y * 0.45, z * 0.45) - 0.5)
    }
    const pad = 1.5
    const reach = shape.reach
    const minU = -reach - pad
    const maxU = reach + pad
    // Screen y grows downward: the top of the piece is at -height * rise.
    const minS = -reach * tilt - shape.height * rise - pad
    const maxS = reach * tilt + pad
    const width = Math.ceil((maxU - minU) * scale)
    const height = Math.ceil((maxS - minS) * scale)
    const rgba = new Uint8ClampedArray(width * height * 4)
    // From the viewer, who sits towards +y and above, into the board.
    const dir = [0, -rise, -tilt]
    const normalAt = (p) => {
        const e = 0.02
        return normalize([
            sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
            sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
            sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])
        ])
    }
    const lamp = LIGHT.map((c) => c * LAMP_DISTANCE)
    const far = 60
    for (let py = 0; py < height; py++) {
        for (let px = 0; px < width; px++) {
            let r = 0
            let g = 0
            let b = 0
            let hits = 0
            for (let sy = 0; sy < supersample; sy++) {
                for (let sx = 0; sx < supersample; sx++) {
                    const u = minU + (px + (sx + 0.5) / supersample) / scale
                    const s = minS + (py + (sy + 0.5) / supersample) / scale
                    // The point on the board under this pixel, then back towards the viewer.
                    const start = [u - dir[0] * far, s / tilt - dir[1] * far, -dir[2] * far]
                    let t = 0
                    let p = null
                    for (let i = 0; i < 240 && t < far * 2; i++) {
                        const q = [
                            start[0] + dir[0] * t,
                            start[1] + dir[1] * t,
                            start[2] + dir[2] * t
                        ]
                        if (q[2] < -0.01) break
                        const d = sdf(q)
                        if (d < 0.003) {
                            p = q
                            break
                        }
                        t += Math.max(d * 0.8, 0.008)
                    }
                    if (p === null) continue
                    let n = normalAt(p)
                    let speck = 1
                    if (finish.mottle !== undefined) {
                        const [lx, ly, lz] = local(p)
                        // Pitted faces: the normal tipped by fine noise.
                        const e = 0.15
                        const f = (a, b, c) => fbm(a * 0.9, b * 0.9, c * 0.9)
                        const here = f(lx, ly, lz)
                        n = normalize([
                            n[0] - (finish.bump * (f(lx + e, ly, lz) - here)) / e,
                            n[1] - (finish.bump * (f(lx, ly + e, lz) - here)) / e,
                            n[2] - (finish.bump * (f(lx, ly, lz + e) - here)) / e
                        ])
                        // Mottled through, with darker and lighter flecks.
                        speck = 1 + finish.mottle * (fbm(lx * 0.13, ly * 0.13, lz * 0.13) - 0.5) * 2
                        const fleck = noise(lx * 2.7 + 5, ly * 2.7, lz * 2.7)
                        if (fleck > 0.78) speck *= 1 - finish.fleck * (fleck - 0.78) * 4
                        else if (fleck < 0.12) speck *= 1 + finish.fleck * (0.12 - fleck) * 3
                    }
                    const toLamp = normalize([lamp[0] - p[0], lamp[1] - p[1], lamp[2] - p[2]])
                    const half = normalize([
                        toLamp[0] - dir[0],
                        toLamp[1] - dir[1],
                        toLamp[2] - dir[2]
                    ])
                    const ndl = n[0] * toLamp[0] + n[1] * toLamp[1] + n[2] * toLamp[2]
                    const diffuse = Math.max(0, ndl)
                    const sky = 0.5 + 0.5 * n[2]
                    // Toward the board a side catches less of the room's light.
                    const foot = Math.min(1, p[2] / (shape.height * 0.9))
                    const occlusion = 0.72 + 0.28 * foot
                    const ndh = Math.max(0, n[0] * half[0] + n[1] * half[1] + n[2] * half[2])
                    const viewDot = Math.max(0, -(n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2]))
                    const fresnel = 0.04 + 0.96 * Math.pow(1 - viewDot, 5)
                    const gloss =
                        (Math.pow(ndh, finish.shineExp) * finish.shine +
                            Math.pow(ndh, finish.sheenExp) * finish.sheen) *
                        (0.6 + 0.4 * fresnel * 10)
                    const light =
                        (0.25 * sky +
                            0.06 +
                            (1 - finish.fill) * 0.95 * diffuse +
                            finish.fill * 0.7 * viewDot) *
                        occlusion
                    let tint = 1
                    if (finish.grain > 0) {
                        const [lx, ly] = local(p)
                        const [along, across] = shape.grainAlongY ? [ly, lx] : [lx, ly]
                        tint = 1 + finish.grain * grain(along, across + p[2] * 0.7)
                    }
                    tint *= speck
                    r += base[0] * light * tint + gloss
                    g += base[1] * light * tint + gloss
                    b += base[2] * light * tint + gloss
                    hits++
                }
            }
            if (hits === 0) continue
            const o = (py * width + px) * 4
            rgba[o] = Math.round(linearToSrgb(r / hits) * 255)
            rgba[o + 1] = Math.round(linearToSrgb(g / hits) * 255)
            rgba[o + 2] = Math.round(linearToSrgb(b / hits) * 255)
            rgba[o + 3] = Math.round((hits / supersample ** 2) * 255)
        }
    }
    return { width, height, anchorX: -minU * scale, anchorY: -minS * scale, rgba }
}

// The piece's shadow on the board, cast away from the lamp, soft at its edges, with a little
// contact shadow close round its foot.
const SHADOW = { color: [0x1c, 0x1a, 0x16], sharpness: 6, strength: 0.42 }

export function renderShadow({ tilt, scale, shape: shapeName, angle, supersample = 2 }) {
    const shape = SHAPES[shapeName]
    const toShape = turned(shape, angle)
    const solid = (x, y, z) => {
        const [lx, ly] = toShape(x, y)
        return shape.sdf(lx, ly, z)
    }
    // The shadow falls away from the lamp: right and away from the viewer.
    const throwX = (-LIGHT[0] / LIGHT[2]) * shape.height
    const throwY = (-LIGHT[1] / LIGHT[2]) * shape.height
    const reach = shape.reach + 3
    const cell = {
        minX: -reach + Math.min(throwX, 0),
        maxX: reach + Math.max(throwX, 0),
        minY: -reach + Math.min(throwY, 0),
        maxY: reach + Math.max(throwY, 0)
    }
    const width = Math.ceil((cell.maxX - cell.minX) * scale)
    const height = Math.ceil((cell.maxY - cell.minY) * tilt * scale)
    const rgba = new Uint8ClampedArray(width * height * 4)
    const shadowAt = (x, y) => {
        const foot = solid(x, y, 0.3)
        if (foot < 0) return 1
        let open = 1
        let t = 0.3
        for (let i = 0; i < 200 && t < 40; i++) {
            const d = solid(x + LIGHT[0] * t, y + LIGHT[1] * t, 0.3 + LIGHT[2] * t)
            if (d < 0.001) {
                open = 0
                break
            }
            open = Math.min(open, (SHADOW.sharpness * d) / t)
            t += Math.min(Math.max(d, 0.12), 1)
        }
        open = Math.min(1, Math.max(0, open))
        const cast = 1 - open * open * (3 - 2 * open)
        const contact = 0.55 * Math.exp(-foot / 1.1)
        return 1 - (1 - cast) * (1 - contact)
    }
    for (let py = 0; py < height; py++) {
        for (let px = 0; px < width; px++) {
            let sum = 0
            for (let sy = 0; sy < supersample; sy++) {
                for (let sx = 0; sx < supersample; sx++) {
                    const x = cell.minX + (px + (sx + 0.5) / supersample) / scale
                    const y = cell.minY + (py + (sy + 0.5) / supersample) / (scale * tilt)
                    sum += shadowAt(x, y)
                }
            }
            const o = (py * width + px) * 4
            rgba[o] = SHADOW.color[0]
            rgba[o + 1] = SHADOW.color[1]
            rgba[o + 2] = SHADOW.color[2]
            rgba[o + 3] = Math.round((SHADOW.strength * sum * 255) / supersample ** 2)
        }
    }
    return { width, height, anchorX: -cell.minX * scale, anchorY: -cell.minY * tilt * scale, rgba }
}
