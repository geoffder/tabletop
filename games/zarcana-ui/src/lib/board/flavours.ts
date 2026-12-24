import type { Point } from '@tabletop/common'
import {
    type BoardView,
    type DrawnEffect,
    FLY_TIME,
    fx,
    GATE_TIME,
    type Ink,
    LAND_TIME,
    MOVE_TIME,
    type Outline,
    plasticColor,
    type PyramidColor,
    type Shade,
    TEMPO,
    type Vec3
} from '@tabletop/card-territory-ui'

// The flavours of the powers only Zarcana has, each after its card's picture, drawn as the shared
// table's own are: plain shapes in the card's colours.

const { dot, easeIn, easeOut, loop, outlineReach, round, sparkle, starPath } = fx

// How far through a stretch of time `t` is, held to between 0 and 1.
function through(t: number, start: number, time: number): number {
    return Math.max(0, Math.min(1, (t - start) / time))
}

function swell(u: number): number {
    return Math.sin(Math.PI * Math.max(0, Math.min(1, u)))
}

function polygon(points: readonly Point[]): string {
    return `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}Z`
}

function polyline(points: readonly Point[]): string {
    return `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}`
}

// A point on the table round `at`: `r` out at `angle`, laid back with the table.
function onTable(at: Point, r: number, angle: number, view: BoardView): Point {
    return { x: at.x + r * Math.cos(angle), y: at.y + r * Math.sin(angle) * view.tilt }
}

// The outline at a share of its size.
function scaled(outline: Outline, share: number): Outline {
    return outline.kind === 'round'
        ? { ...outline, reach: outline.reach * share }
        : { ...outline, width: outline.width * share, height: outline.height * share }
}

// How far out along `angle`, on the table, the outline reaches.
function edgeAt(outline: Outline, angle: number): number {
    if (outline.kind === 'round') return outline.reach
    const lies = angle - (outline.turn * Math.PI) / 180
    return Math.min(
        outline.width / 2 / Math.max(1e-6, Math.abs(Math.cos(lies))),
        outline.height / 2 / Math.max(1e-6, Math.abs(Math.sin(lies)))
    )
}

function heart(at: Point, size: number, turn: number): string {
    if (size <= 0.4) return ''
    const points = Array.from({ length: 18 }, (_, index) => {
        const a = (index / 18) * Math.PI * 2
        const x = (16 * Math.sin(a) ** 3 * size) / 17
        const y =
            (-(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) *
                size) /
            17
        return {
            x: at.x + x * Math.cos(turn) - y * Math.sin(turn),
            y: at.y + x * Math.sin(turn) + y * Math.cos(turn)
        }
    })
    return polygon(points)
}

// A crescent moon, its horns to the right, `r` across.
function crescentMoon(at: Point, r: number, turn = -0.35): string {
    if (r <= 0.5) return ''
    const horn = 0.92
    const top = { x: at.x + r * Math.cos(turn - horn), y: at.y + r * Math.sin(turn - horn) }
    const foot = { x: at.x + r * Math.cos(turn + horn), y: at.y + r * Math.sin(turn + horn) }
    return (
        `M${round(top.x)} ${round(top.y)}` +
        `A${round(r)} ${round(r)} 0 1 0 ${round(foot.x)} ${round(foot.y)}` +
        `A${round(r * 0.86)} ${round(r * 0.86)} 0 1 1 ${round(top.x)} ${round(top.y)}Z`
    )
}

// Gold, lit from above: a face of it, and one in shade.
const GOLD: Shade = {
    angle: 90,
    stops: [
        [0, '#fff3b0'],
        [0.3, '#f8cf3f'],
        [0.68, '#dd9a1a'],
        [1, '#a8650c']
    ]
}
const GOLD_BAR: Shade = {
    angle: 90,
    stops: [
        [0, '#c9860f'],
        [0.28, '#ffe98a'],
        [0.6, '#eab02a'],
        [1, '#94560a']
    ]
}
const GOLD_EDGE = '#5a3306'

// A crown `size` from its middle to its side: five points tipped with pearls, over a red lining, on
// a band set with jewels.
type Crown = { gold: string; lining: string; pearls: string; band: string; jewels: string }
const CROWN_INKS: Record<keyof Crown, Ink> = {
    lining: {
        fill: {
            angle: 90,
            stops: [
                [0, '#d8323c'],
                [1, '#6d0d1a']
            ]
        },
        stroke: '#4d0a12',
        width: 1.3
    },
    gold: { fill: GOLD, stroke: GOLD_EDGE, width: 1.6 },
    band: { fill: GOLD_BAR, stroke: GOLD_EDGE, width: 1.4 },
    pearls: {
        fill: {
            angle: 90,
            stops: [
                [0, '#ffffff'],
                [1, '#cfc4b4']
            ]
        },
        stroke: GOLD_EDGE,
        width: 1.1
    },
    jewels: {
        fill: {
            angle: 60,
            stops: [
                [0, '#ff8c96'],
                [0.5, '#d81e36'],
                [1, '#7c0618']
            ]
        },
        stroke: '#4d0a12',
        width: 0.9
    }
}
const CROWN_PARTS = ['lining', 'gold', 'band', 'pearls', 'jewels'] as const

function crown(at: Point, size: number, turn = 0): Crown {
    const place = (x: number, y: number) => ({
        x: at.x + (x * Math.cos(turn) - y * Math.sin(turn)) * size,
        y: at.y + (x * Math.sin(turn) + y * Math.cos(turn)) * size
    })
    const tips: [number, number][] = [
        [-1.04, -0.42],
        [-0.56, -0.66],
        [0, -0.86],
        [0.56, -0.66],
        [1.04, -0.42]
    ]
    const dips: [number, number][] = [
        [-0.72, -0.02],
        [-0.26, -0.06],
        [0.26, -0.06],
        [0.72, -0.02]
    ]
    const bow = (x: number) => 0.13 * (1 - (x / 0.82) ** 2)
    const curve = (y: number) => [-0.82, -0.42, 0, 0.42, 0.82].map((x) => place(x, y + bow(x)))
    const points = tips.flatMap((tip, index) => {
        const dip = dips[index]
        return dip ? [place(...tip), place(...dip)] : [place(...tip)]
    })
    const jewel = (x: number, r: number) => {
        const { x: cx, y: cy } = place(x, 0.46 + bow(x))
        return polygon([
            { x: cx, y: cy - r * size },
            { x: cx + r * size * 1.15, y: cy },
            { x: cx, y: cy + r * size },
            { x: cx - r * size * 1.15, y: cy }
        ])
    }
    return {
        gold: polygon([...points, ...curve(0.4).reverse()]),
        band: polygon([...curve(0.28), ...curve(0.64).reverse()]),
        lining: polygon([
            place(-0.8, 0.3),
            place(-0.74, -0.24),
            place(-0.3, -0.42),
            place(0.3, -0.42),
            place(0.74, -0.24),
            place(0.8, 0.3)
        ]),
        pearls: tips
            .map(([x, y]) => place(x, y))
            .map(({ x, y }) => dot(x, y, size * 0.13))
            .join(''),
        jewels: jewel(-0.48, 0.09) + jewel(0, 0.12) + jewel(0.48, 0.09)
    }
}

// The Lovers: two lights, rose and gold, wind down round each other and meet where the pyramid
// lands, and hearts rise from it.
export function lovers(at: Point, outline: Outline, height: number): DrawnEffect {
    const HEARTS = 0.85 * TEMPO
    const reach = outlineReach(outline)
    return {
        kind: 'drawn',
        length: LAND_TIME + HEARTS,
        paints: {
            wide: { stroke: '#ff7d9c' },
            line: { stroke: '#fff0d6' },
            glow: { fill: '#ffb9c8' },
            bits: { fill: '#f0476f', stroke: '#7d1433', width: 1 },
            bitsLight: { fill: '#ffc84a', stroke: '#8a5a08', width: 1 }
        },
        draw(t, pen, view) {
            const down = t / LAND_TIME
            let rose = ''
            let gold = ''
            let halo = ''
            if (down < 1) {
                for (let trail = 0; trail < 7; trail++) {
                    const v = down - trail * 0.045
                    if (v <= 0) continue
                    const out = (reach * 1.3 + 34) * (1 - easeIn(v)) + 3
                    const angle = v * Math.PI * 2.4
                    const y = at.y - (height + 46) * view.rise * (1 - v) - height * 0.25 * view.rise
                    const r = 7.5 * (1 - trail * 0.13)
                    const across = Math.cos(angle) * out
                    const deep = Math.sin(angle) * out * 0.35
                    rose += dot(at.x + across, y + deep, r)
                    gold += dot(at.x - across, y - deep, r)
                    if (trail === 0) {
                        halo += dot(at.x + across, y + deep, 15) + dot(at.x - across, y - deep, 15)
                    }
                }
            }
            const after = (t - LAND_TIME) / HEARTS
            const ring = through(after, 0, 0.6)
            const rings =
                after > 0 && ring < 1 ? loop(at, outline, view, 4 + 40 * easeOut(ring)) : ''
            if (after > 0) {
                for (let index = 0; index < 9; index++) {
                    const v = through(after, (index % 3) * 0.07, 0.8)
                    if (v <= 0 || v >= 1) continue
                    const angle = ((index * 0.618) % 1) * Math.PI * 2
                    const out = reach * 0.7 + (24 + 9 * (index % 3)) * easeOut(v)
                    const from = onTable(at, out, angle, view)
                    const rise = (height * 0.35 + 52 * easeOut(v)) * view.rise
                    const place = { x: from.x + Math.sin(v * 7 + index) * 4, y: from.y - rise }
                    const drawn = heart(
                        place,
                        (11 + 3 * (index % 3)) * swell(v ** 0.6),
                        (index % 2 ? 1 : -1) * 0.25
                    )
                    if (index % 2 === 0) rose += drawn
                    else gold += drawn
                }
            }
            pen('bits', rose)
            pen('bitsLight', gold)
            pen('glow', halo, 0.4)
            pen('wide', rings, 0.45 * (1 - ring), 8)
            pen('line', rings, 0.95 * (1 - ring), 2.5)
        }
    }
}

// The Hanged Man: the space itself opens, a dark whirl drawing everything on it down.
const PIT = 0.95 * TEMPO
export function hangedMan(at: Point, outline: Outline): DrawnEffect {
    const reach = outlineReach(outline)
    return {
        kind: 'drawn',
        length: PIT,
        lead: 0.16 * TEMPO,
        paints: {
            wash: { fill: '#0b0a1e' },
            wide: { stroke: '#3b2a78' },
            line: { stroke: '#b7a5ff' },
            sparks: { stroke: '#d9ccff' },
            bitsLight: { fill: '#e9e2ff' }
        },
        draw(t, pen, view) {
            const u = t / PIT
            const open = easeOut(through(u, 0, 0.18))
            const shut = easeIn(through(u, 0.55, 0.45))
            const share = open * (1 - 0.98 * shut)
            const pit = scaled(outline, share)
            const still = u < 1
            pen('wash', still ? loop(at, pit, view, 3) : '', 0.9)
            pen('wide', still ? loop(at, pit, view, 4) : '', 0.8, 7)
            // The whirl: arms winding in, faster as it closes.
            let arms = ''
            const size = reach * share * 1.02
            for (let arm = 0; arm < 4 && size > 4; arm++) {
                const points = Array.from({ length: 16 }, (_, step) => {
                    const along = step / 15
                    const angle = arm * (Math.PI / 2) + along * 2.6 + t * 9 + 5 * shut
                    return onTable(at, size * (1 - along * 0.88), angle, view)
                })
                arms += polyline(points)
            }
            pen('line', arms, 0.75 * open * (1 - shut * 0.5), 2.4)
            // Streaks drawn in from round about.
            let streaks = ''
            let motes = ''
            for (let index = 0; index < 16; index++) {
                const v = (u * 1.7 + index * 0.137) % 1
                if (u > 0.75) continue
                const angle = index * 2.4 + v * 0.7
                const far = reach * (1.7 - 1.1 * easeIn(v)) + 14
                const a = onTable(at, far, angle, view)
                const b = onTable(at, far + 16 * swell(v), angle - 0.12, view)
                if (index % 3 === 0) motes += dot(a.x, a.y, 2.6 * swell(v))
                else streaks += polyline([a, b])
            }
            pen('sparks', streaks, 0.7 * open, 1.8)
            pen('bitsLight', motes, 0.9)
        }
    }
}

// A tongue of flame `size` tall over its foot, its tip licking about; `share` of it, for the hotter
// flames within.
function flame(foot: Point, size: number, share: number, sway: number): string {
    if (size * share <= 0.6) return ''
    const STEPS = 11
    const side = (sign: number) =>
        Array.from({ length: STEPS + 1 }, (_, step) => {
            const v = step / STEPS
            const width = Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.14) ** 0.62) * (1 - v) ** 0.45
            const bend = Math.sin(v * 4.2 + sway) * v ** 1.4 * 0.24
            return {
                x: foot.x + (sign * width * 0.34 + bend) * size * share,
                y: foot.y - (v * share + (1 - share) * 0.12) * size
            }
        })
    return polygon([...side(-1), ...side(1).reverse()])
}

// Fire, from its red edge to its white heart: how much of a flame each is.
const FIRE = [
    { ink: { fill: '#ffb84a' }, share: 1.28, opacity: 0.28 },
    { ink: { fill: '#e8391a', stroke: '#8c1a08', width: 1 }, share: 1, opacity: 1 },
    { ink: { fill: '#ff8a1c' }, share: 0.76, opacity: 1 },
    { ink: { fill: '#ffd23f' }, share: 0.53, opacity: 1 },
    { ink: { fill: '#fffbe0' }, share: 0.29, opacity: 0.95 }
] as const

// A block of masonry thrown through the air: its faces towards the viewer, lit from above.
type Block = {
    half: Vec3
    velocity: Vec3
    height: number
    axis: Vec3
    spin: number
    start: number
    from: Point
}

const LIGHT: Vec3 = normalize([-0.45, -0.35, 0.82])
const CUBE = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1]
] as const

function turned([x, y, z]: Vec3, [a, b, c]: Vec3, angle: number): Vec3 {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const along = (x * a + y * b + z * c) * (1 - cos)
    return [
        x * cos + (b * z - c * y) * sin + a * along,
        y * cos + (c * x - a * z) * sin + b * along,
        z * cos + (a * y - b * x) * sin + c * along
    ]
}

// Its faces by how they are lit: bright, plain, in shade.
function blockFaces(
    block: Block,
    at: Point,
    height: number,
    angle: number,
    share: number,
    view: BoardView
): [string, string, string] {
    const faces: [string, string, string] = ['', '', '']
    for (const [axis, u, v] of CUBE) {
        for (const side of [-1, 1]) {
            const point = (us: number, vs: number): Vec3 => {
                const corner: [number, number, number] = [0, 0, 0]
                corner[axis] = side * block.half[axis] * share
                corner[u] = us * block.half[u] * share
                corner[v] = vs * block.half[v] * share
                return turned(corner, block.axis, angle)
            }
            const outward: [number, number, number] = [0, 0, 0]
            outward[axis] = side
            const normal = turned(outward, block.axis, angle)
            const seen = normal.reduce(
                (sum, value, index) => sum + value * (view.toViewer[index] ?? 0),
                0
            )
            if (seen <= 0) continue
            const lit = normal.reduce((sum, value, index) => sum + value * (LIGHT[index] ?? 0), 0)
            const corners = [point(-1, -1), point(1, -1), point(1, 1), point(-1, 1)].map(
                ([x, y, z]) => ({
                    x: at.x + x,
                    y: at.y - y * view.tilt - (z + height) * view.rise
                })
            )
            faces[lit > 0.5 ? 0 : lit > -0.05 ? 1 : 2] += polygon(corners)
        }
    }
    return faces
}

function normalize([x, y, z]: Vec3): Vec3 {
    const length = Math.hypot(x, y, z) || 1
    return [x / length, y / length, z / length]
}

// The Tower, as on its card: lightning strikes, the tower's stones fly and tumble across the table,
// its crown is knocked off the top, and flames fall.
const BOLT = 0.13 * TEMPO
export function tower(at: Point, outline: Outline): DrawnEffect {
    const AFTER = 1.05 * TEMPO
    const GRAVITY = 1050
    const random = fx.seeded(Math.round(at.x * 7 + at.y * 13) + 41)
    const between = (low: number, high: number) => low + (high - low) * random()
    const forked = (from: Point, to: Point, steps: number, wild: number): Point[] =>
        Array.from({ length: steps + 1 }, (_, step) => {
            const along = step / steps
            const off = step === 0 || step === steps ? 0 : (random() - 0.5) * wild
            return {
                x: from.x + (to.x - from.x) * along + off,
                y: from.y + (to.y - from.y) * along
            }
        })
    const bolts = [
        forked({ x: at.x + 46, y: at.y - 330 }, at, 9, 62),
        forked({ x: at.x - 30, y: at.y - 330 }, at, 9, 70)
    ]
    const forks = bolts.map((bolt) =>
        [3, 5, 6].map((joint, index) => {
            const from = bolt[joint] ?? at
            const side = index % 2 === 0 ? 1 : -1
            return forked(from, { x: from.x + side * (46 + 20 * random()), y: from.y + 62 }, 4, 26)
        })
    )
    const BLOCKS = 13
    const blocks: Block[] = Array.from({ length: BLOCKS }, (_, index) => {
        const angle = (index / BLOCKS) * Math.PI * 2 + between(-0.25, 0.25)
        const speed = between(70, 270)
        const size = index < 5 ? between(11, 16) : between(5, 10)
        return {
            half: [size, size * between(0.6, 0.85), size * between(0.5, 0.75)],
            velocity: [Math.cos(angle) * speed, Math.sin(angle) * speed, between(190, 430)],
            height: between(4, 44),
            axis: normalize([between(-1, 1), between(-1, 1), between(-0.6, 0.6)]),
            spin: between(5, 13) * (random() < 0.5 ? -1 : 1),
            start: between(0, 6),
            from: { x: at.x + Math.cos(angle) * 16, y: at.y - Math.sin(angle) * 11 }
        }
    })
    // Flames falling as on the card, and more left burning a moment where the tower stood.
    const falling = Array.from({ length: 10 }, () => ({
        x: between(-108, 108),
        top: between(80, 195),
        start: between(0, 0.32),
        size: between(23, 36),
        phase: between(0, 6)
    }))
    const burning = Array.from({ length: 7 }, (_, index) => ({
        x: (index - 3) * 19 + between(-6, 6),
        y: between(-10, 18),
        start: between(0.02, 0.12),
        size: between(30, 52),
        phase: between(0, 6)
    }))
    // Where a block is `s` seconds after it is thrown: up and down, a lower bounce, then sliding.
    const thrown = ({ velocity, height }: Block, s: number) => {
        const [vx, vy, vz] = velocity
        const lands = (vz + Math.sqrt(vz * vz + 2 * GRAVITY * height)) / GRAVITY
        const again = (0.62 * vz) / GRAVITY
        const flown = Math.min(s, lands) + 0.5 * Math.min(Math.max(0, s - lands), again)
        const slid = 0.16 * (1 - Math.exp(-7 * Math.max(0, s - lands - again)))
        const hop = s - lands
        return {
            x: vx * (flown + slid),
            y: vy * (flown + slid),
            z:
                s < lands
                    ? height + vz * s - 0.5 * GRAVITY * s * s
                    : hop < again
                      ? 0.31 * vz * hop - 0.5 * GRAVITY * hop * hop
                      : 0,
            turns: flown + slid
        }
    }
    return {
        kind: 'drawn',
        length: BOLT + AFTER,
        lead: BOLT,
        paints: {
            wash: { fill: '#ffd34d' },
            wide: { fill: '#d8cfbf', stroke: '#8d8474', width: 1.2 },
            line: { stroke: '#fff3c0' },
            glow: { fill: '#ffdf6b' },
            core: { stroke: '#ffc928', width: 13 },
            sparks: { stroke: '#fffdf0', width: 5 },
            bits: { fill: '#8f8475', stroke: '#241f1a', width: 1.2 },
            bitsLight: { fill: '#c9bda8', stroke: '#241f1a', width: 1.2 },
            extra: { fill: '#574e44', stroke: '#241f1a', width: 1.2 }
        },
        inks: [...CROWN_PARTS.map((part) => CROWN_INKS[part]), ...FIRE.map(({ ink }) => ink)],
        draw(t, pen, view) {
            // Down in a flash, then again by another way, fainter.
            const after = t - BOLT
            const down = through(t, 0, BOLT)
            const flicker = after < 0 ? 0 : Math.floor(after / (0.07 * TEMPO))
            const which = flicker < 2 ? 0 : 1
            const bright = after < 0 ? 1 : ([1, 0.45, 0.85, 0.5, 0.25, 0][flicker] ?? 0)
            const bolt = bolts[which] ?? []
            const shown = bolt.slice(0, Math.max(2, Math.ceil(bolt.length * down)))
            let path = bright > 0 && t > 0 ? polyline(shown) : ''
            if (down >= 1 && bright > 0) path += (forks[which] ?? []).map(polyline).join('')
            pen('core', path, 0.65 * bright, 13)
            pen('sparks', path, bright, 4.5)
            const u = through(after, 0, 0.42 * TEMPO)
            const lit = after > 0 && u < 1
            pen('wash', lit ? loop(at, outline, view, 4) : '', 0.75 * (1 - u))
            pen(
                'glow',
                lit ? starPath(at, 44 + 60 * easeOut(u), 20 + 16 * u, 9, 0.3) : '',
                0.8 * (1 - u) ** 1.4
            )
            pen('line', lit ? loop(at, outline, view, 6 + 52 * easeOut(u)) : '', 1 - u, 3)

            // Dust rolling out over the table.
            const settling = through(after, 0, 0.75 * TEMPO)
            let dust = ''
            for (let index = 0; index < 18 && after > 0 && settling < 1; index++) {
                const angle = (index / 18) * Math.PI * 2 + (index % 2) * 0.2
                const out = (index % 3 === 0 ? 62 : 92) * easeOut(settling) + 18
                const puff = onTable(at, out, angle, view)
                dust += dot(
                    puff.x,
                    puff.y - 8 * settling,
                    (8 + 4 * (index % 3)) * Math.min(1, settling * 7) * (1 - easeIn(settling))
                )
            }
            pen('wide', dust, 0.85)

            const v = after / AFTER
            const flying = v > 0 && v < 1
            const share = 1 - easeIn(through(v, 0.8, 0.2))
            const faces: [string, string, string] = ['', '', '']
            if (flying) {
                for (const block of blocks) {
                    const { x, y, z, turns } = thrown(block, after)
                    const place = { x: block.from.x + x, y: block.from.y - y * view.tilt }
                    const low = Math.max(z, block.half[2] * share)
                    blockFaces(
                        block,
                        place,
                        low,
                        block.start + block.spin * turns,
                        share,
                        view
                    ).forEach((face, index) => (faces[index] = (faces[index] ?? '') + face))
                }
            }
            pen('bitsLight', faces[0])
            pen('bits', faces[1])
            pen('extra', faces[2])

            // The crown off the tower's top, end over end.
            const tossed = through(after, 0, 0.8 * TEMPO)
            const top = {
                x: at.x + 118 * tossed,
                y: at.y - (70 + 300 * tossed * (1 - tossed * 1.12)) * Math.max(0.35, view.rise)
            }
            const off = crown(top, 21 * (1 - easeIn(through(tossed, 0.82, 0.18))), tossed * 7.5)
            CROWN_PARTS.forEach((part, index) => pen(index, flying && tossed < 1 ? off[part] : ''))

            const fires = [
                ...falling.flatMap(({ x, top, start, size, phase }) => {
                    const w = through(after, start * TEMPO, 0.62 * TEMPO)
                    if (w <= 0 || w >= 1) return []
                    return [
                        {
                            foot: {
                                x: at.x + x + 6 * Math.sin(w * 8 + phase),
                                y: at.y - top * (1 - easeIn(w)) * Math.max(0.5, view.rise)
                            },
                            size: size * Math.min(1, w * 5) * (1 - easeIn(through(w, 0.7, 0.3))),
                            sway: t * 17 + phase
                        }
                    ]
                }),
                ...burning.flatMap(({ x, y, start, size, phase }) => {
                    const w = through(after, start * TEMPO, 0.8 * TEMPO)
                    if (w <= 0 || w >= 1) return []
                    const flicker = 0.88 + 0.12 * Math.sin(t * 31 + phase)
                    return [
                        {
                            foot: { x: at.x + x, y: at.y + y * view.tilt },
                            size: size * Math.min(1, w * 6) * (1 - easeIn(w)) * flicker,
                            sway: t * 14 + phase
                        }
                    ]
                })
            ]
            FIRE.forEach(({ share, opacity }, index) => {
                pen(
                    CROWN_PARTS.length + index,
                    fires.map(({ foot, size, sway }) => flame(foot, size, share, sway)).join(''),
                    opacity
                )
            })
        }
    }
}

// The Emperor's demand, over his attack: as many cards as he asks for are pulled out of the pyramid
// struck, gather in a fan over his own under his crown, and are taken in.
export function levy(from: Point, to: Point, count: number, start: number): DrawnEffect {
    const EACH = 0.48 * TEMPO
    const GAP = 0.1 * TEMPO
    const HOLD = 0.3 * TEMPO
    const TAKE = 0.26 * TEMPO
    const gathered = start + (count - 1) * GAP + EACH
    const WIDTH = 33
    const fan = { x: to.x, y: to.y - 34 }
    return {
        kind: 'drawn',
        length: gathered + HOLD + TAKE,
        backs: Array.from({ length: count }, () => ({})),
        paints: {},
        inks: CROWN_PARTS.map((part) => CROWN_INKS[part]),
        backsAt: 0,
        draw(t, pen, _view, lay) {
            const taken = easeIn(through(t, gathered + HOLD, TAKE))
            for (let index = 0; index < count; index++) {
                const v = through(t, start + index * GAP, EACH)
                if (v <= 0 || taken >= 1) {
                    lay(index)
                    continue
                }
                const eased = v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2
                const leaf = index - (count - 1) / 2
                const place = { x: fan.x + leaf * 20, y: fan.y + Math.abs(leaf) * 4 }
                const x = from.x + (place.x - from.x) * eased
                const y = from.y + (place.y - from.y) * eased - 62 * swell(eased)
                lay(index, {
                    x: x + (to.x - x) * taken,
                    y: y + (to.y - y) * taken,
                    width: WIDTH * Math.min(1, 0.35 + v * 3) * (1 - 0.75 * taken),
                    turn:
                        leaf * 15 * eased + 200 * (1 - eased) * (index % 2 ? 1 : -1) * (1 - eased),
                    opacity: Math.min(1, v * 6)
                })
            }
            const shown = through(t, start, 0.24 * TEMPO)
            const pop = shown < 1 ? 1.18 * Math.sin((shown * Math.PI) / 1.7) : 1
            const over = { x: to.x, y: fan.y - 47 + 30 * taken }
            const worn =
                shown > 0 && taken < 1 ? crown(over, 27 * pop * (1 - 0.6 * taken)) : undefined
            CROWN_PARTS.forEach((part, index) => pen(index, worn?.[part] ?? ''))
        }
    }
}

// Death's two blows as one: a scythe swept back across after the sword, dark with a pale edge.
export function scythe(at: Point, start: number): DrawnEffect {
    const SWEEP = 0.36 * TEMPO
    const FADE = 0.3 * TEMPO
    return {
        kind: 'drawn',
        length: start + SWEEP + FADE,
        paints: {
            extra: { fill: '#17121f' },
            extraLight: { fill: '#f3efff' }
        },
        draw(t, pen, view) {
            const head = easeOut(through(t, start, SWEEP))
            const tail = easeIn(through(t, start + SWEEP * 0.45, SWEEP * 0.55 + FADE * 0.7))
            if (head <= tail) {
                pen('extra', '')
                pen('extraLight', '')
                return
            }
            const blade = (width: number, inset: number) => {
                const from = 0.62
                const to = -Math.PI - 0.5
                const outer: Point[] = []
                const inner: Point[] = []
                for (let step = 0; step <= 20; step++) {
                    const share = step / 20
                    const along = tail + (head - tail) * share
                    const angle = from + (to - from) * along
                    const thick = width * Math.sin(Math.PI * Math.min(1, share * 0.62 + 0.03))
                    const point = (r: number) => ({
                        x: at.x + r * Math.cos(angle),
                        y: at.y - 6 * view.rise + r * Math.sin(angle) * 0.6
                    })
                    outer.push(point(88 - inset))
                    inner.push(point(88 - inset - thick))
                }
                return polygon([...outer, ...inner.reverse()])
            }
            pen('extra', blade(42, 0), 0.92 * (1 - tail * 0.5))
            pen('extraLight', blade(9, 0), 1 - tail * 0.5)
        }
    }
}

// The Wheel of Fortune: a wheel turns round the card as it comes down, and stops as it lands.
export function wheel(at: Point, outline: Outline): DrawnEffect {
    const AFTER = 0.7 * TEMPO
    const length = FLY_TIME + AFTER
    const r = outlineReach(outline) * 1.62
    return {
        kind: 'drawn',
        length,
        paints: {
            wash: { fill: '#f0c04a' },
            wide: { stroke: '#8a5a12' },
            line: { stroke: '#ffd766' },
            bitsLight: { fill: '#fff4cf' }
        },
        draw(t, pen, view) {
            const shown = easeOut(through(t, 0, 0.18 * TEMPO))
            const gone = through(t, length - 0.4 * TEMPO, 0.4 * TEMPO)
            // Fast, slowing until it clicks to rest just after the card lands.
            const spin = through(t, 0, FLY_TIME + 0.18 * TEMPO)
            const turn = (1 - (1 - spin) ** 3) * Math.PI * 3.25
            const size = r * (0.7 + 0.3 * shown) * (1 + 0.12 * gone)
            const rim = (radius: number) => loop(at, { kind: 'round', reach: radius }, view, 0)
            let spokes = ''
            let beads = ''
            for (let index = 0; index < 8; index++) {
                const angle = turn + (index / 8) * Math.PI * 2
                const outer = onTable(at, size * 1.08, angle, view)
                spokes += polyline([onTable(at, size * 0.2, angle, view), outer])
                beads += sparkle(outer.x, outer.y, index % 2 === 0 ? 9 : 6)
            }
            const d = gone < 1 ? rim(size) + rim(size * 0.8) + rim(size * 0.2) + spokes : ''
            const opacity = shown * (1 - gone)
            pen('wide', d, 0.85 * opacity, 7)
            pen('line', d, opacity, 3)
            const landed = through(t, FLY_TIME, 0.4 * TEMPO)
            pen(
                'wash',
                landed > 0 && landed < 1 ? loop(at, outline, view, 6) : '',
                0.55 * (1 - landed)
            )
            pen('bitsLight', gone < 1 ? beads : '', opacity)
        }
    }
}

// Temperance: water pours from the minion in an arc and pools under the card as it lands, lifting
// whoever stands there.
export function temperance(from: Point, at: Point, outline: Outline): DrawnEffect {
    const AFTER = 0.7 * TEMPO
    const bend = { x: (from.x + at.x) / 2, y: Math.min(from.y, at.y) - 74 }
    const point = (v: number) => {
        const w = 1 - v
        return {
            x: w * w * from.x + 2 * w * v * bend.x + v * v * at.x,
            y: w * w * from.y + 2 * w * v * bend.y + v * v * at.y
        }
    }
    return {
        kind: 'drawn',
        length: FLY_TIME + AFTER,
        paints: {
            wash: { fill: '#7ec8f5' },
            wide: { stroke: '#3f8fd6' },
            line: { stroke: '#e4f6ff' },
            glow: { fill: '#4c9fe6' },
            core: { fill: '#d6f0ff' },
            bitsLight: { fill: '#c4e8ff', stroke: '#3f8fd6', width: 0.8 }
        },
        draw(t, pen, view) {
            const head = easeIn(through(t, 0, 0.3 * TEMPO))
            const tail = easeIn(through(t, FLY_TIME * 0.72, 0.36 * TEMPO))
            const stream = (width: number, wave: number) => {
                if (head - tail < 0.02) return ''
                const left: Point[] = []
                const right: Point[] = []
                for (let step = 0; step <= 26; step++) {
                    const share = step / 26
                    const v = tail + (head - tail) * share
                    const here = point(v)
                    const next = point(Math.min(1, v + 0.02))
                    const back = point(Math.max(0, v - 0.02))
                    const length = Math.hypot(next.x - back.x, next.y - back.y) || 1
                    const n = { x: -(next.y - back.y) / length, y: (next.x - back.x) / length }
                    const ripple = 1 + 0.28 * Math.sin(v * 26 - t * 34)
                    const half = (width / 2) * ripple * Math.min(1, share * 9 + 0.35)
                    const sway = wave * Math.sin(v * 15 - t * 24)
                    left.push({ x: here.x + n.x * (half + sway), y: here.y + n.y * (half + sway) })
                    right.push({ x: here.x - n.x * (half - sway), y: here.y - n.y * (half - sway) })
                }
                return polygon([...left, ...right.reverse()])
            }
            pen('glow', stream(15, 0), 0.9)
            pen('core', stream(5, 2.5))
            // It pools as soon as it reaches the table, and spreads in rings as the card lands.
            const pool = through(t, 0.26 * TEMPO, FLY_TIME * 0.7)
            const dry = through(t, FLY_TIME, AFTER)
            pen(
                'wash',
                pool > 0 && dry < 1 ? loop(at, scaled(outline, easeOut(pool)), view, 14 * dry) : '',
                0.6 * (1 - dry)
            )
            let rings = ''
            let fade = 0
            for (const delay of [0.24, 0.42, FLY_TIME / TEMPO, FLY_TIME / TEMPO + 0.12]) {
                const u = (t - delay * TEMPO) / (0.5 * TEMPO)
                if (u <= 0 || u >= 1) continue
                rings += loop(at, outline, view, 2 + 38 * easeOut(u))
                fade = Math.max(fade, 1 - u)
            }
            pen('wide', rings, 0.45 * fade, 7)
            pen('line', rings, 0.95 * fade, 2.4)
            let drops = ''
            for (let index = 0; index < 12; index++) {
                const v = through(t, (0.28 + 0.045 * index) * TEMPO, 0.36 * TEMPO)
                if (v <= 0 || v >= 1) continue
                const angle = index * 2.4
                const splash = onTable(at, 12 + 34 * v, angle, view)
                drops += dot(splash.x, splash.y - 46 * swell(v) * view.rise, 3.4 * (1 - 0.6 * v))
            }
            pen('bitsLight', drops)
        }
    }
}

// The Sun: rays, straight and waving by turns as on its card, open round the card as it lands.
export function sun(at: Point, outline: Outline): DrawnEffect {
    const AFTER = 0.85 * TEMPO
    const length = FLY_TIME + AFTER
    const reach = outlineReach(outline)
    return {
        kind: 'drawn',
        length,
        paints: {
            wash: { fill: '#ffd23e', stroke: '#c67a0a', width: 1.4 },
            wide: { stroke: '#ff9f1c' },
            line: { stroke: '#fff2b8' },
            bitsLight: { fill: '#fff6cf' }
        },
        draw(t, pen, view) {
            const risen = easeOut(through(t, FLY_TIME * 0.35, FLY_TIME * 0.75))
            const gone = through(t, length - 0.45 * TEMPO, 0.45 * TEMPO)
            const turn = t * 0.55
            const long = (62 + 7 * Math.sin(t * 9)) * risen * (1 + 0.25 * gone)
            let rays = ''
            for (let index = 0; index < 16; index++) {
                const angle = turn + (index / 16) * Math.PI * 2
                const inner = edgeAt(outline, angle) + 5
                const outer = inner + long
                const half = 11 / inner
                if (index % 2 === 0) {
                    rays += polygon([
                        onTable(at, inner, angle - half, view),
                        onTable(at, outer, angle, view),
                        onTable(at, inner, angle + half, view)
                    ])
                    continue
                }
                const side = (sign: number) =>
                    Array.from({ length: 9 }, (_, step) => {
                        const along = step / 8
                        const r = inner + (outer * 0.93 - inner) * along
                        const sway = half * 0.6 * Math.sin(along * 7 + t * 10)
                        return onTable(at, r, angle + sway + sign * half * 0.7 * (1 - along), view)
                    })
                rays += polygon([...side(-1), ...side(1).reverse()])
            }
            pen('wash', risen > 0 && gone < 1 ? rays : '', 0.95 * (1 - gone))
            const landed = through(t, FLY_TIME, 0.5 * TEMPO)
            const ring =
                landed > 0 && landed < 1 ? loop(at, outline, view, 4 + 46 * easeOut(landed)) : ''
            pen('wide', ring, 0.6 * (1 - landed), 9)
            pen('line', ring, 1 - landed, 3)
            let glints = ''
            for (let index = 0; index < 9; index++) {
                const v = through(t, FLY_TIME + index * 0.035 * TEMPO, 0.5 * TEMPO)
                if (v <= 0 || v >= 1) continue
                const from = onTable(at, reach * (0.7 + 0.5 * v), index * 2.4, view)
                glints += sparkle(
                    from.x,
                    from.y - 36 * easeOut(v) * view.rise,
                    (7 + 3 * (index % 3)) * swell(v)
                )
            }
            pen('bitsLight', glints)
        }
    }
}

// The Star: a great star opens over the minion, and a star falls from it to the hand for each card
// drawn.
export function star(at: Point, base: Point, outline: Outline, count: number): DrawnEffect {
    const OPEN = 0.3 * TEMPO
    const FALL = 0.55 * TEMPO
    const GAP = 0.09 * TEMPO
    const length = OPEN + (count - 1) * GAP + FALL + 0.15 * TEMPO
    return {
        kind: 'drawn',
        length,
        paints: {
            wide: { stroke: '#6fb4ff' },
            line: { stroke: '#eaf4ff' },
            glow: { fill: '#8fc4ff' },
            core: { fill: '#ffe680', stroke: '#8a6a10', width: 1.2 },
            sparks: { stroke: '#fff1b0' },
            bitsLight: { fill: '#fffbe6', stroke: '#8a6a10', width: 1 }
        },
        draw(t, pen, view) {
            const open = easeOut(through(t, 0, OPEN))
            const gone = through(t, length - 0.3 * TEMPO, 0.3 * TEMPO)
            const top = { x: at.x, y: at.y - 40 }
            const size = 44 * open * (1 - gone) + 2 * Math.sin(t * 22) * open
            const great = size > 1
            pen('core', great ? starPath(top, size, size * 0.36, 8, -Math.PI / 2) : '')
            pen(
                'glow',
                great ? starPath(top, size * 1.8, size * 0.5, 8, -Math.PI / 2 + 0.2) : '',
                0.45
            )
            let trails = ''
            let stars = ''
            for (let index = 0; index < count; index++) {
                const v = through(t, OPEN * 0.7 + index * GAP, FALL)
                if (v <= 0 || v >= 1) continue
                const side = (index - (count - 1) / 2) * 78
                const place = (u: number) => ({
                    x: top.x + side * easeOut(u),
                    y: top.y - 52 * swell(Math.min(1, u * 1.5)) + 300 * easeIn(u)
                })
                const here = place(v)
                const back = [0.05, 0.1, 0.15].map((lag) => place(Math.max(0, v - lag)))
                trails += polyline([here, ...back])
                stars += starPath(here, 21 * (1 - 0.3 * v), 8.6, 5, -Math.PI / 2 + v * 4)
            }
            pen('sparks', trails, 0.75, 5)
            pen('bitsLight', stars)
            const ring = through(t, 0, 0.5 * TEMPO)
            const d = ring < 1 ? loop(base, outline, view, 4 + 30 * easeOut(ring)) : ''
            pen('wide', d, 0.4 * (1 - ring), 7)
            pen('line', d, 0.9 * (1 - ring), 2.2)
        }
    }
}

// The High Priestess: her two pillars, one dark and one light, rise either side of the minion, and
// the moon between them.
export function highPriestess(base: Point, tip: Point, outline: Outline): DrawnEffect {
    const RISE = 0.36 * TEMPO
    const length = 1.15 * TEMPO
    const reach = outlineReach(outline) + 38
    const pillar = (x: number, up: number, tall: number, view: BoardView): string => {
        if (up <= 0.02) return ''
        const foot = base.y + 5
        const top = foot - tall * up
        const half = 11
        const wide = 16
        const lip = Math.min(9, tall * up * 0.3)
        return (
            polygon([
                { x: x - wide, y: foot },
                { x: x - wide, y: foot - lip * 0.6 },
                { x: x - half, y: foot - lip },
                { x: x - half, y: top + lip },
                { x: x - wide, y: top + lip * 0.4 },
                { x: x - wide, y: top },
                { x: x + wide, y: top },
                { x: x + wide, y: top + lip * 0.4 },
                { x: x + half, y: top + lip },
                { x: x + half, y: foot - lip },
                { x: x + wide, y: foot - lip * 0.6 },
                { x: x + wide, y: foot }
            ]) + loop({ x, y: foot }, { kind: 'round', reach: wide }, view, 0)
        )
    }
    return {
        kind: 'drawn',
        length,
        paints: {
            wash: { fill: '#2f6bc4' },
            line: { stroke: '#dcebff' },
            glow: { fill: '#a9cdff' },
            core: { fill: '#fffdf2', stroke: '#6b86b8', width: 1.2 },
            bits: { fill: '#23242f', stroke: '#c9d8f5', width: 1.2 },
            bitsLight: { fill: '#f2efe4', stroke: '#4a4d5e', width: 1.2 }
        },
        draw(t, pen, view) {
            const up = easeOut(through(t, 0, RISE))
            const gone = through(t, length - 0.28 * TEMPO, 0.28 * TEMPO)
            const shown = 1 - gone
            const tall = Math.max(108, base.y - tip.y + 40)
            pen('bits', gone < 1 ? pillar(base.x - reach, up, tall, view) : '', shown)
            pen('bitsLight', gone < 1 ? pillar(base.x + reach, up, tall, view) : '', shown)
            const moon = easeOut(through(t, RISE * 0.55, 0.4 * TEMPO))
            const at = { x: base.x, y: base.y - tall * (0.55 + 0.62 * moon) }
            pen('core', moon > 0 && gone < 1 ? crescentMoon(at, 25 * moon) : '', shown)
            pen('glow', moon > 0 && gone < 1 ? dot(at.x, at.y, 42 * moon) : '', 0.35 * shown)
            const pool = gone < 1 ? loop(base, { kind: 'round', reach: reach + 16 }, view, 0) : ''
            pen('wash', pool, 0.4 * up * shown)
            pen('line', pool, 0.8 * up * shown, 1.8)
        }
    }
}

// The Moon: the card and all on it cross in moonlight, a crescent over them, and silver rings where
// they come down.
export function moon(
    from: Point,
    to: Point,
    fromOutline: Outline,
    toOutline: Outline
): DrawnEffect {
    const AFTER = 0.6 * TEMPO
    const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2)
    return {
        kind: 'drawn',
        length: MOVE_TIME + AFTER,
        paints: {
            wash: { fill: '#8fb0e8' },
            wide: { stroke: '#7f9fe0' },
            line: { stroke: '#f1f6ff' },
            glow: { fill: '#c7d8ff' },
            core: { fill: '#fffbe0', stroke: '#8a86a8', width: 1.2 },
            bitsLight: { fill: '#eef3ff' }
        },
        draw(t, pen, view) {
            const v = ease(through(t, 0, MOVE_TIME))
            const here = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }
            const gone = through(t, MOVE_TIME + 0.25 * TEMPO, AFTER - 0.25 * TEMPO)
            const up = easeOut(through(t, 0, MOVE_TIME * 0.5))
            const sky = { x: here.x, y: here.y - 146 * up }
            pen('core', gone < 1 ? crescentMoon(sky, 32 * up) : '', 1 - gone)
            pen('glow', gone < 1 ? dot(sky.x, sky.y, 50 * up) : '', 0.28 * (1 - gone))
            const leave = through(t, 0, MOVE_TIME)
            pen('wash', leave < 1 ? loop(from, fromOutline, view, 4) : '', 0.55 * (1 - leave))
            let rings = ''
            let fade = 0
            for (const delay of [0, 0.12]) {
                const u = (t - MOVE_TIME * 0.92 - delay * TEMPO) / (0.42 * TEMPO)
                if (u <= 0 || u >= 1) continue
                rings += loop(to, toOutline, view, 3 + 34 * easeOut(u))
                fade = Math.max(fade, 1 - u)
            }
            pen('wide', rings, 0.5 * fade, 8)
            pen('line', rings, fade, 2.6)
            let motes = ''
            for (let index = 0; index < 14; index++) {
                const along = (index + 0.5) / 14
                const u = through(t, along * MOVE_TIME, 0.55 * TEMPO)
                if (u <= 0 || u >= 1) continue
                const x =
                    from.x + (to.x - from.x) * ease(along) + (((index * 0.618) % 1) - 0.5) * 90
                const y =
                    from.y +
                    (to.y - from.y) * ease(along) +
                    (((index * 0.37) % 1) - 0.5) * 60 * view.tilt
                motes += sparkle(x, y - 26 * u * view.rise, (5 + (index % 3) * 2) * swell(u))
            }
            pen('bitsLight', motes)
        }
    }
}

// The Gateway: a gate opens under the minion and another where it goes, light standing in each.
export function gateway(
    from: Point,
    to: Point,
    fromOutline: Outline,
    toOutline: Outline
): DrawnEffect {
    const length = GATE_TIME + 0.35 * TEMPO
    return {
        kind: 'drawn',
        length,
        paints: {
            wash: { fill: '#10283c' },
            wide: { stroke: '#1f9e96' },
            line: { stroke: '#bffcf0' },
            glow: { fill: '#5fe3d4' },
            sparks: { stroke: '#d8fff8' }
        },
        draw(t, pen, view) {
            let floors = ''
            let rims = ''
            let light = ''
            let rays = ''
            for (const [at, outline, opens, shuts] of [
                [from, fromOutline, 0, GATE_TIME * 0.5],
                [to, toOutline, GATE_TIME * 0.3, GATE_TIME]
            ] as const) {
                const open = easeOut(through(t, opens, 0.2 * TEMPO))
                const shut = easeIn(through(t, shuts, 0.3 * TEMPO))
                const wide = open * (1 - shut)
                if (wide <= 0.02) continue
                const reach = (outlineReach(outline) * 1.35 + 16) * wide
                const ring: Outline = { kind: 'round', reach }
                floors += loop(at, ring, view, 0)
                rims += loop(at, ring, view, 0)
                // Marks winding round inside the rim.
                for (let index = 0; index < 10; index++) {
                    const angle = (index / 10) * Math.PI * 2 + t * 5
                    rims += polyline([
                        onTable(at, reach * 0.94, angle, view),
                        onTable(at, reach * 0.74, angle + 0.3, view)
                    ])
                }
                const tall = 112 * wide
                light += polygon([
                    { x: at.x - reach * 0.96, y: at.y },
                    { x: at.x - reach * 0.7, y: at.y - tall },
                    { x: at.x + reach * 0.7, y: at.y - tall },
                    { x: at.x + reach * 0.96, y: at.y }
                ])
                for (let index = 0; index < 9; index++) {
                    const u = (t * 2.3 + index * 0.31) % 1
                    const x = at.x + (((index * 0.618) % 1) - 0.5) * reach * 1.7
                    const y = at.y - u * tall
                    rays += polyline([
                        { x, y },
                        { x, y: y - 20 * swell(u) }
                    ])
                }
            }
            pen('wash', floors, 0.9)
            pen('wide', rims, 0.9, 8)
            pen('line', rims, 1, 3)
            pen('glow', light, 0.26)
            pen('sparks', rays, 0.8, 2)
        }
    }
}

// Justice: her sword stands point up over the minion and her scales hang from it, a pan enamelled in
// each player's colour with their hand in it, its cards edged alike. They tip; the hands cross over,
// each into the other's pan; and they come level.
export function justice(
    at: Point,
    base: Point,
    outline: Outline,
    colors: readonly [PyramidColor, PyramidColor]
): DrawnEffect {
    const length = 1.6 * TEMPO
    const ARM = 74
    const DROP = 56
    const PAN = 34
    const RIM = 8.5
    const CARD = 27
    const LEAVES = [-1, 0, 1]
    const enamel = (color: PyramidColor): Shade => ({
        angle: 90,
        stops: [
            [0, plasticColor(color, 'pale')],
            [0.24, plasticColor(color, 'lit')],
            [0.6, plasticColor(color, 'body')],
            [1, plasticColor(color, 'deep')]
        ]
    })
    const hollow = (color: PyramidColor): Shade => ({
        angle: 90,
        stops: [
            [0, plasticColor(color, 'deep')],
            [1, plasticColor(color, 'body')]
        ]
    })
    const [mine, theirs] = colors
    const STEEL = '#2f3850'
    const INKS = {
        hollowLeft: { fill: hollow(mine), stroke: GOLD_EDGE, width: 1.4 },
        hollowRight: { fill: hollow(theirs), stroke: GOLD_EDGE, width: 1.4 },
        chains: { stroke: '#7a4d0c', width: 1.2 },
        links: { fill: '#f2c544', stroke: '#6b410a', width: 0.7 },
        blade: {
            fill: {
                angle: 0,
                stops: [
                    [0, '#ffffff'],
                    [1, '#c4d1e8']
                ]
            },
            stroke: STEEL,
            width: 1.5
        },
        bevel: {
            fill: {
                angle: 0,
                stops: [
                    [0, '#7f93b8'],
                    [1, '#b9c7de']
                ]
            }
        },
        fuller: { stroke: '#5d6f94', width: 1.3 },
        guard: { fill: GOLD, stroke: GOLD_EDGE, width: 1.5 },
        grip: {
            fill: {
                angle: 0,
                stops: [
                    [0, '#8f2f2a'],
                    [0.45, '#c9564a'],
                    [1, '#54130f']
                ]
            },
            stroke: '#3d0c0a',
            width: 1.2
        },
        beam: { fill: GOLD_BAR, stroke: GOLD_EDGE, width: 1.6 },
        boss: { fill: GOLD, stroke: GOLD_EDGE, width: 1.5 },
        jewel: {
            fill: {
                angle: 55,
                stops: [
                    [0, '#ffffff'],
                    [0.35, '#bfe6ff'],
                    [1, '#2f78b8']
                ]
            },
            stroke: '#1c3f63',
            width: 1
        },
        gemLeft: { fill: enamel(mine), stroke: GOLD_EDGE, width: 1.3 },
        gemRight: { fill: enamel(theirs), stroke: GOLD_EDGE, width: 1.3 },
        bowlLeft: { fill: enamel(mine), stroke: GOLD_EDGE, width: 1.5 },
        bowlRight: { fill: enamel(theirs), stroke: GOLD_EDGE, width: 1.5 },
        rims: { fill: GOLD_BAR, stroke: GOLD_EDGE, width: 1.1 },
        gleam: { fill: '#ffffff' }
    } satisfies Record<string, Ink>
    type Part = keyof typeof INKS
    const isPart = (name: string): name is Part => name in INKS
    const PARTS = Object.keys(INKS).filter(isPart)
    return {
        kind: 'drawn',
        length,
        backs: colors.flatMap((color) => LEAVES.map(() => ({ edge: plasticColor(color, 'body') }))),
        backsAt: PARTS.indexOf('bowlLeft'),
        inks: PARTS.map((part) => INKS[part]),
        paints: {
            wash: { fill: '#fff3c9' },
            line: { stroke: '#fff2c4' }
        },
        draw(t, pen, view, lay) {
            const up = easeOut(through(t, 0, 0.26 * TEMPO))
            const gone = through(t, length - 0.24 * TEMPO, 0.24 * TEMPO)
            const shown = 1 - gone
            const settle = through(t, 0.12 * TEMPO, 1.1 * TEMPO)
            const tip = 0.34 * Math.cos(settle * Math.PI * 3.5) * (1 - settle) ** 0.8
            const visible = up > 0.05 && gone < 1
            const ink = (part: Part, d: string, opacity = 1) =>
                pen(PARTS.indexOf(part), visible ? d : '', opacity * shown)

            const foot = { x: at.x, y: at.y + 6 }
            const place = (x: number, y: number) => ({ x: foot.x + x * up, y: foot.y - y * up })
            const pivot = place(0, 118)
            const spot = ({ x, y }: Point, r: number) => dot(x, y, r * up)

            // The sword: its blade's two faces, its guard curling up at the ends, a bound grip.
            ink(
                'blade',
                polygon([
                    place(-7, 30),
                    place(-5.5, 142),
                    place(0, 160),
                    place(5.5, 142),
                    place(7, 30)
                ])
            )
            ink('bevel', polygon([place(0, 30), place(0, 158), place(4.6, 141.5), place(6, 30)]))
            ink('fuller', polyline([place(0, 34), place(0, 132)]), 0.8)
            const guard = [
                [-27, 35],
                [-25, 28],
                [-15, 25.5],
                [-6, 23],
                [6, 23],
                [15, 25.5],
                [25, 28],
                [27, 35],
                [21, 33.5],
                [12, 32],
                [0, 34],
                [-12, 32],
                [-21, 33.5]
            ] as const
            ink('guard', polygon(guard.map(([x, y]) => place(x, y))) + spot(place(0, 1), 6))
            ink(
                'grip',
                polygon([
                    place(-3.6, 24),
                    place(-4.4, 14),
                    place(-3.6, 5),
                    place(3.6, 5),
                    place(4.4, 14),
                    place(3.6, 24)
                ])
            )

            // The beam, swelling at its middle, its ends curling up to where the chains hang.
            const along = (x: number, y: number) => ({
                x: pivot.x + (x * Math.cos(tip) - y * Math.sin(tip)) * up,
                y: pivot.y + (x * Math.sin(tip) + y * Math.cos(tip)) * up
            })
            const STEPS = 20
            const edge = (sign: number) =>
                Array.from({ length: STEPS + 1 }, (_, step) => {
                    const x = -ARM + (step / STEPS) * ARM * 2
                    const share = Math.abs(x) / ARM
                    const thick =
                        2.3 + 4.6 * (1 - share) ** 2 + 1.5 * Math.sin(share * Math.PI * 3) ** 2
                    return along(x, -9 * share ** 3 + sign * thick)
                })
            ink('beam', polygon([...edge(-1), ...edge(1).reverse()]))
            ink('boss', spot(pivot, 11))
            ink('jewel', spot(pivot, 6.3))
            const ends = [along(-ARM, -9), along(ARM, -9)] as const
            const [leftEnd, rightEnd] = ends
            ink('gemLeft', spot(leftEnd, 6))
            ink('gemRight', spot(rightEnd, 6))

            // The pans hang plumb however the beam tips.
            const pans = [
                { x: leftEnd.x, y: leftEnd.y + DROP * up },
                { x: rightEnd.x, y: rightEnd.y + DROP * up }
            ] as const
            const [left, right] = pans
            const r = PAN * up
            const rim = RIM * up
            const mouth = ({ x, y }: Point) =>
                `M${round(x - r)} ${round(y)}A${round(r)} ${round(rim)} 0 1 1 ${round(x + r)} ${round(y)}A${round(r)} ${round(rim)} 0 1 1 ${round(x - r)} ${round(y)}Z`
            const bowl = ({ x, y }: Point) =>
                `M${round(x - r)} ${round(y)}A${round(r)} ${round(rim)} 0 0 0 ${round(x + r)} ${round(y)}` +
                `C${round(x + r * 0.82)} ${round(y + 27 * up)} ${round(x - r * 0.82)} ${round(y + 27 * up)} ${round(x - r)} ${round(y)}Z`
            const lip = ({ x, y }: Point) =>
                `M${round(x - r - 1.5)} ${round(y - 1)}A${round(r + 1.5)} ${round(rim)} 0 0 0 ${round(x + r + 1.5)} ${round(y - 1)}` +
                `L${round(x + r + 1.5)} ${round(y + 3.4 * up)}A${round(r + 1.5)} ${round(rim)} 0 0 1 ${round(x - r - 1.5)} ${round(y + 3.4 * up)}Z`
            const shine = ({ x, y }: Point) =>
                `M${round(x - r * 0.66)} ${round(y + 12.5 * up)}Q${round(x - r * 0.42)} ${round(y + 18.5 * up)} ${round(x - r * 0.05)} ${round(y + 20 * up)}` +
                `Q${round(x - r * 0.38)} ${round(y + 14.5 * up)} ${round(x - r * 0.66)} ${round(y + 12.5 * up)}Z`
            ink('hollowLeft', mouth(left))
            ink('hollowRight', mouth(right))
            ink('bowlLeft', bowl(left))
            ink('bowlRight', bowl(right))
            ink('rims', lip(left) + lip(right))
            ink('gleam', shine(left) + shine(right), 0.6)
            const chains = ends.flatMap((end, index) => {
                const pan = pans[index === 0 ? 0 : 1]
                return [-0.97, 0, 0.97].map((share) => ({
                    end,
                    to: { x: pan.x + share * r, y: pan.y - (share === 0 ? rim : 0) }
                }))
            })
            ink('chains', chains.map(({ end, to }) => polyline([end, to])).join(''))
            const LINKS = 7
            ink(
                'links',
                chains
                    .flatMap(({ end, to }) =>
                        Array.from({ length: LINKS }, (_, link) => {
                            const share = (link + 1) / (LINKS + 0.6)
                            return dot(
                                end.x + (to.x - end.x) * share,
                                end.y + (to.y - end.y) * share,
                                1.7 * up
                            )
                        })
                    )
                    .join('')
            )

            // The hands cross, one over the other, closing up as they go.
            const cross = through(t, 0.44 * TEMPO, 0.52 * TEMPO)
            const v = cross < 0.5 ? 2 * cross * cross : 1 - (-2 * cross + 2) ** 2 / 2
            colors.forEach((_, hand) => {
                const from = pans[hand === 0 ? 0 : 1]
                const to = pans[hand === 0 ? 1 : 0]
                const lift = hand === 0 ? 74 : 16
                LEAVES.forEach((leaf, index) => {
                    const back = hand * LEAVES.length + index
                    if (!visible) {
                        lay(back)
                        return
                    }
                    const spread = 1 - 0.7 * swell(v)
                    lay(back, {
                        x: from.x + (to.x - from.x) * v + leaf * 12 * spread * up,
                        y:
                            from.y +
                            (to.y - from.y) * v -
                            (17 - Math.abs(leaf) * 2.5 + lift * swell(v)) * up,
                        width: CARD * up,
                        turn: leaf * 17 * spread,
                        opacity: shown
                    })
                })
            })
            const level = through(t, 1.05 * TEMPO, 0.4 * TEMPO)
            const lit = level > 0 && level < 1
            pen(
                'line',
                lit ? loop(base, outline, view, 4 + 36 * easeOut(level)) : '',
                1 - level,
                2.5
            )
            pen('wash', lit ? loop(base, outline, view, 14) : '', 0.5 * swell(level))
        }
    }
}
