import type { Point } from '@tabletop/common'
import {
    type BoardView,
    type DrawnEffect,
    FLY_TIME,
    fx,
    MOVE_TIME,
    PYRAMID_BASE,
    ROCKET_TIME,
    rocketAt,
    type RocketFlight,
    type Outline,
    TEMPO
} from '@tabletop/card-territory-ui'

// The flavours only Zark City has: an egg hatching, an ace's wings under a card, and the light
// that runs along a power block.

const { easeIn, easeOut, loop, outlineReach, round, sparkle, starPath } = fx

function through(t: number, start: number, time: number): number {
    return Math.max(0, Math.min(1, (t - start) / time))
}

function eased(v: number): number {
    return v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2
}

function polygon(points: readonly Point[]): string {
    return `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}Z`
}

// When the pyramid in the egg comes out, once its card has landed.
const LAID = 0.12 * TEMPO
const ROCK = 0.42 * TEMPO
export const HATCHES = FLY_TIME + LAID + ROCK

// An egg on the card just laid rocks, cracks and falls apart round the pyramid in it.
export function hatching(at: Point, height: number, outline: Outline): DrawnEffect {
    const APART = 0.6 * TEMPO
    const wide = outlineReach(outline) * 1.35 + 9
    const tall = height * 0.62 + 16
    const TEETH = 8
    const placed = (points: readonly Point[], middle: Point, turn: number, share: number) =>
        polygon(
            points.map(({ x, y }) => ({
                x: middle.x + (x * Math.cos(turn) - y * Math.sin(turn)) * share,
                y: middle.y + (x * Math.sin(turn) + y * Math.cos(turn)) * share
            }))
        )
    // The shell from one side of the crack round to the other, narrower at the top.
    const half = (upper: boolean): Point[] => {
        const points: Point[] = []
        for (let step = 0; step <= 16; step++) {
            const angle = (step / 16) * Math.PI * (upper ? -1 : 1)
            const narrow = upper ? 1 - 0.14 * Math.sin((step / 16) * Math.PI) : 1
            points.push({
                x: Math.cos(angle) * wide * narrow,
                y: Math.sin(angle) * (upper ? tall * 1.12 : tall * 0.82)
            })
        }
        return points
    }
    const crackAt = (tooth: number): Point => ({
        x: wide * (-1 + (2 * tooth) / TEETH),
        y: tooth <= 0 || tooth >= TEETH ? 0 : (tooth % 2 === 0 ? 1 : -1) * tall * 0.13
    })
    const crack = Array.from({ length: TEETH + 1 }, (_, tooth) => crackAt(tooth))
    const whole = [...half(true), ...half(false).reverse()]
    return {
        kind: 'drawn',
        length: HATCHES + APART,
        paints: {
            wide: { stroke: '#e2b84a' },
            line: { stroke: '#fff6d8' },
            core: { fill: '#fbf3df', stroke: '#7a6748', width: 1.8 },
            sparks: { stroke: '#5c4a2e' },
            bits: { fill: '#c9a97a' },
            bitsLight: { fill: '#fff3c4' }
        },
        draw(t, pen, view) {
            const shown = easeOut(through(t, FLY_TIME, LAID))
            const middle = { x: at.x, y: at.y - tall * 0.72 * view.rise }
            const rock = through(t, FLY_TIME + LAID, ROCK)
            const apart = through(t, HATCHES, APART)
            const lean = rock < 1 ? 0.2 * Math.sin(rock * Math.PI * 5) * (0.5 + rock) : 0
            if (shown <= 0 || apart >= 1) {
                for (const layer of [
                    'core',
                    'sparks',
                    'bits',
                    'bitsLight',
                    'wide',
                    'line'
                ] as const) {
                    pen(layer, '')
                }
                return
            }
            const out = easeOut(apart)
            const top = {
                x: middle.x + 36 * out,
                y: middle.y - 58 * Math.sin(Math.PI * Math.min(1, apart * 0.95)) + 30 * apart
            }
            const foot = { x: middle.x - 13 * out, y: middle.y + 5 * out }
            pen(
                'core',
                apart === 0
                    ? placed(whole, middle, lean, shown)
                    : placed([...half(false), ...crack], foot, lean - 0.3 * out, 1) +
                          placed([...half(true), ...crack], top, lean + 2.3 * out, 1),
                1 - easeIn(apart)
            )
            // Speckles, and the crack running across before it gives.
            let speckles = ''
            if (apart === 0) {
                for (let index = 0; index < 9; index++) {
                    const angle = index * 2.4
                    const r = Math.sqrt((index + 0.6) / 9) * 0.78
                    speckles += fx.dot(
                        middle.x + Math.cos(angle) * wide * r * shown,
                        middle.y + Math.sin(angle) * tall * r * 0.9 * shown,
                        1.7 + (index % 3) * 0.7
                    )
                }
            }
            pen('bits', speckles, 0.9 * shown)
            const cracked = through(rock, 0.35, 0.6)
            const run = crack.slice(0, Math.ceil(TEETH * cracked) + 1).map(({ x, y }) => ({
                x: middle.x + x * Math.cos(lean) - y * Math.sin(lean),
                y: middle.y + x * Math.sin(lean) + y * Math.cos(lean)
            }))
            const showing = cracked > 0 && apart === 0
            pen('sparks', showing ? polygon(run).slice(0, -1) : '', 1, 2.2)
            const burst = through(t, HATCHES, 0.42 * TEMPO)
            pen(
                'bitsLight',
                burst > 0 && burst < 1
                    ? starPath(middle, 18 + 40 * easeOut(burst), 9 + 12 * burst, 9, 0.2)
                    : '',
                0.75 * (1 - burst)
            )
            const ring =
                burst > 0 && burst < 1 ? loop(at, outline, view, 6 + 34 * easeOut(burst)) : ''
            pen('wide', ring, 0.5 * (1 - burst), 7)
            pen('line', ring, 1 - burst, 2.4)
        }
    }
}

// A card flown by an ace beats a wing at either side as it crosses, and sheds feathers.
export function wings(from: Point, to: Point, outline: Outline, color: string): DrawnEffect {
    const OPEN = 0.12 * TEMPO
    const FOLD = 0.26 * TEMPO
    const FEATHER = 0.75 * TEMPO
    const half = outline.kind === 'card' ? outline.width / 2 : outline.reach
    // A feather from its root, `long` along `angle`, a little curved.
    const feather = (root: Point, angle: number, long: number, wide: number): string => {
        const tip = { x: root.x + Math.cos(angle) * long, y: root.y + Math.sin(angle) * long }
        const n = { x: -Math.sin(angle) * wide, y: Math.cos(angle) * wide }
        const mid = { x: (root.x + tip.x) / 2, y: (root.y + tip.y) / 2 }
        return (
            `M${round(root.x)} ${round(root.y)}` +
            `Q${round(mid.x + n.x * 1.5)} ${round(mid.y + n.y * 1.5)} ${round(tip.x)} ${round(tip.y)}` +
            `Q${round(mid.x - n.x * 0.7)} ${round(mid.y - n.y * 0.7)} ${round(root.x)} ${round(root.y)}Z`
        )
    }
    return {
        kind: 'drawn',
        length: MOVE_TIME + FEATHER,
        paints: {
            wide: { stroke: color },
            line: { stroke: '#ffffff' },
            bits: { fill: color, stroke: '#2a2a36', width: 1.2 },
            core: { fill: '#fdfcf6', stroke: '#3a3a4a', width: 1.4 },
            bitsLight: { fill: '#fdfcf6', stroke: '#6a6a7a', width: 0.9 }
        },
        draw(t, pen, view) {
            const v = eased(through(t, 0, MOVE_TIME))
            const here = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }
            const open =
                easeOut(through(t, 0, OPEN)) *
                (1 - easeIn(through(t, MOVE_TIME + 0.05 * TEMPO, FOLD)))
            const beat = Math.sin(t * 25) * 0.42
            let white = ''
            let tinted = ''
            if (open > 0.03) {
                for (const side of [-1, 1]) {
                    const root = { x: here.x + side * half * 0.86, y: here.y - 6 }
                    for (let index = 0; index < 6; index++) {
                        const spread = -1.05 + index * 0.3 + beat * (1 - index * 0.09)
                        const angle = side === 1 ? spread : Math.PI - spread
                        const long = (92 - index * 9) * open
                        white += feather(root, angle, long, 9)
                        if (index < 5) tinted += feather(root, angle + side * 0.13, long * 0.52, 7)
                    }
                }
            }
            pen('core', white)
            pen('bits', tinted)
            let shed = ''
            for (let index = 0; index < 11; index++) {
                const along = (index + 0.5) / 11
                const u = through(t, along * MOVE_TIME, FEATHER)
                if (u <= 0 || u >= 1) continue
                const e = eased(along)
                const side = index % 2 === 0 ? 1 : -1
                const root = {
                    x:
                        from.x +
                        (to.x - from.x) * e +
                        side * (half + 14) +
                        Math.sin(u * 8 + index) * 11,
                    y: from.y + (to.y - from.y) * e - 40 * view.rise * (1 - u) + 26 * u
                }
                shed += feather(
                    root,
                    0.6 * Math.sin(u * 8 + index) + (side < 0 ? 2.6 : 0.5),
                    19 * (1 - easeIn(u)),
                    4
                )
            }
            pen('bitsLight', shed)
            const land = through(t, MOVE_TIME * 0.95, 0.42 * TEMPO)
            const gust = land > 0 && land < 1 ? loop(to, outline, view, 4 + 40 * easeOut(land)) : ''
            pen('wide', gust, 0.5 * (1 - land), 8)
            pen('line', gust, 1 - land, 2.4)
        }
    }
}

// A pyramid flown as a rocket: it blasts off in a ring of smoke, burns low as it crosses, and brakes
// on its flame as it comes down.
export function exhaust(flight: RocketFlight, foot: Outline): DrawnEffect {
    const SMOKE = 0.5 * TEMPO
    const width = PYRAMID_BASE[flight.size] * flight.scale
    const onScreen = (over: Point, [x, y, z]: readonly number[], view: BoardView): Point => ({
        x: over.x + (x ?? 0),
        y: over.y - (y ?? 0) * view.tilt - (z ?? 0) * view.rise
    })
    // How hard it burns: full to lift off, low across, and full again to brake.
    const thrust = (u: number) =>
        u >= 1 ? 0 : 0.6 + 0.4 * Math.max(1 - through(u, 0.22, 0.2), through(u, 0.6, 0.14))
    const PUFFS = 15
    return {
        kind: 'drawn',
        length: ROCKET_TIME + SMOKE,
        paints: {
            wash: { fill: '#e9e5dc', stroke: '#8f8b98', width: 1.2 },
            wide: { fill: '#ff5a1f', stroke: '#8f2408', width: 1.2 },
            line: { fill: '#ffb21f' },
            core: { fill: '#ff5a1f', stroke: '#8f2408', width: 1.2 },
            bits: { fill: '#ffb21f' },
            bitsLight: { fill: '#fffbe0' }
        },
        draw(t, pen, view) {
            const u = t / ROCKET_TIME
            const { over, up, tail, nose } = rocketAt(flight, view, Math.min(1, u))
            const burn = thrust(u) * Math.min(1, u * 14) * Math.min(1, (1 - u) * 12)
            const flicker = 1 + 0.14 * Math.sin(t * 95) + 0.09 * Math.sin(t * 57)
            // A tongue of flame out of the base, away from the nose, stopped short by the table.
            const flame = (long: number, wide: number) => {
                const room = nose[2] > 0.05 ? (tail[2] + 5) / nose[2] : Infinity
                const reach = Math.min(long * burn * flicker, room)
                if (reach < 2) return ''
                const root = onScreen(over, tail, view)
                const end = onScreen(
                    over,
                    tail.map((value, axis) => value - (nose[axis] ?? 0) * reach),
                    view
                )
                const dx = end.x - root.x
                const dy = end.y - root.y
                const length = Math.hypot(dx, dy) || 1
                const n = { x: (-dy / length) * wide, y: (dx / length) * wide }
                const belly = { x: root.x + dx * 0.3, y: root.y + dy * 0.3 }
                const at = (point: Point) => `${round(point.x)} ${round(point.y)}`
                const side = (sign: number) => ({
                    x: belly.x + n.x * sign * 1.25,
                    y: belly.y + n.y * sign * 1.25
                })
                return (
                    `M${round(root.x + n.x * 0.55)} ${round(root.y + n.y * 0.55)}` +
                    `Q${at(side(1))} ${at(end)}` +
                    `Q${at(side(-1))} ${round(root.x - n.x * 0.55)} ${round(root.y - n.y * 0.55)}Z`
                )
            }
            // Behind the pyramid, on the layers under it, while its base faces away from the viewer.
            const [across, away, high] = view.toViewer
            const facing = nose[0] * across + nose[1] * away + nose[2] * high < 0
            const seen = facing ? 1 : 1.55
            const outer = flame(width * 1.6 * seen, width * 0.44)
            const inner = flame(width * 1.1 * seen, width * 0.3)
            // Low over a card, its fire spreads on it.
            const low = Math.max(0, 1 - up / 62) * burn
            const pool = (share: number) =>
                low > 0.04
                    ? starPath(
                          over,
                          width * share * low * flicker,
                          width * share * 0.68 * low,
                          11,
                          t * 3
                      )
                    : ''
            pen('core', facing ? outer : '')
            pen('bits', facing ? inner : '')
            pen('bitsLight', facing ? flame(width * 0.65, width * 0.17) : '')
            pen('wide', pool(1.25) + (facing ? '' : outer))
            pen('line', pool(0.92) + (facing ? '' : inner))
            // Puffs left along the way, spreading as they thin.
            let puffs = ''
            for (let index = 0; index < PUFFS; index++) {
                const born = 0.08 + (index / PUFFS) * 0.78
                const age = (t - born * ROCKET_TIME) / SMOKE
                if (age <= 0 || age >= 1) continue
                const then = rocketAt(flight, view, born)
                const back = width * 0.95
                const place = onScreen(
                    then.over,
                    then.tail.map((value, axis) => value - (then.nose[axis] ?? 0) * back),
                    view
                )
                const spread = ((index * 0.618) % 1) - 0.5
                const r = width * (0.11 + 0.17 * easeOut(age)) * (1 - easeIn(age))
                puffs += fx.dot(
                    place.x + spread * 13,
                    Math.min(place.y, then.over.y + 6) - 9 * age,
                    r
                )
            }
            // Smoke rolling out over the table as it leaves, and as it lands.
            let dust = ''
            for (const [at, start] of [
                [flight.from, 0.02],
                [flight.to, 0.84]
            ] as const) {
                const age = (t - start * ROCKET_TIME) / SMOKE
                if (age <= 0 || age >= 1) continue
                for (let index = 0; index < 11; index++) {
                    const angle = (index / 11) * Math.PI * 2 + 0.3 * (index % 2)
                    const out =
                        outlineReach(foot) * 0.6 + (width * 0.75 + 6 * (index % 3)) * easeOut(age)
                    dust += fx.dot(
                        at.x + Math.cos(angle) * out,
                        at.y + Math.sin(angle) * out * view.tilt,
                        width *
                            (0.13 + 0.03 * (index % 3)) *
                            (1 - easeIn(age)) *
                            Math.min(1, age * 8)
                    )
                }
            }
            pen('wash', puffs + dust, 0.95)
        }
    }
}

// The three cards of a power block light one after another.
export function powerBlock(
    cards: readonly { at: Point; outline: Outline }[],
    start: number
): DrawnEffect {
    const STEP = 0.24 * TEMPO
    const HOLD = 0.75 * TEMPO
    const end = start + STEP * (cards.length - 1)
    return {
        kind: 'drawn',
        length: end + HOLD,
        paints: {
            extraLine: { stroke: '#ffd23e' },
            extra: { fill: '#ffe27a' },
            extraLight: { fill: '#fffbe8', stroke: '#a87608', width: 1.2 }
        },
        draw(t, pen, view) {
            let rings = ''
            let glow = ''
            let light = ''
            const gone = through(t, end + HOLD * 0.55, HOLD * 0.45)
            cards.forEach(({ at, outline }, index) => {
                const lit = through(t, start + index * STEP, 0.3 * TEMPO)
                if (lit <= 0) return
                rings += loop(at, outline, view, 3 + 16 * (1 - easeOut(lit)))
                if (lit < 1) glow += loop(at, outline, view, 0)
                for (let glint = 0; glint < 6; glint++) {
                    const v = through(t, start + index * STEP + glint * 0.03 * TEMPO, 0.55 * TEMPO)
                    if (v <= 0 || v >= 1) continue
                    const angle = glint * 2.4 + index
                    const r = outlineReach(outline) * (0.7 + 0.5 * v)
                    light += sparkle(
                        at.x + Math.cos(angle) * r,
                        at.y + Math.sin(angle) * r * view.tilt - 34 * v * view.rise,
                        (10 + 4 * (glint % 3)) * Math.sin(Math.PI * v)
                    )
                }
            })
            pen('extraLine', rings, 1 - gone, 6)
            pen('extra', glow, 0.45)
            pen('extraLight', light)
        }
    }
}

// How far towards the player the cards an attack spends strike from.
export const HAND_REACH = 330
