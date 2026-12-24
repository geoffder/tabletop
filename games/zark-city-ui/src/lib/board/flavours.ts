import type { Point } from '@tabletop/common'
import {
    type Appearance,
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

// An egg on the card just laid rocks and cracks; the pyramid in it pushes up, wearing the top of the
// shell for a hat, tips it off, and the rest of the shell falls open round it as it steps down.
const LAID = FLY_TIME + 0.12 * TEMPO
const POPS = LAID + 0.46 * TEMPO
const RISEN = POPS + 0.24 * TEMPO
const DOFFS = RISEN + 0.14 * TEMPO
const OPENS = DOFFS + 0.16 * TEMPO
const STANDS = OPENS + 0.26 * TEMPO
const HATCHED = OPENS + 0.55 * TEMPO

type Egg = { wide: number; tall: number; rises: number }

function eggOf(height: number, outline: Outline): Egg {
    const tall = height * 0.62 + 16
    return { wide: outlineReach(outline) * 1.35 + 9, tall, rises: tall * 0.52 }
}

// Out to its place and a little past it, then back.
function spring(u: number): number {
    if (u <= 0) return 0
    if (u >= 1) return 1
    return 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2
}

export function hatchling(pieceId: number, height: number, outline: Outline): Appearance {
    const { rises } = eggOf(height, outline)
    return {
        pieceId,
        length: HATCHED,
        pose(t) {
            const out = spring(through(t, POPS, RISEN - POPS))
            const step = through(t, OPENS, STANDS - OPENS)
            const landing = through(t, STANDS, 0.16 * TEMPO)
            const settling = 7 * Math.sin(Math.PI * landing)
            return {
                shown: t >= LAID,
                up:
                    step < 1
                        ? rises * out * (1 - easeIn(step)) + 9 * Math.sin(Math.PI * step)
                        : settling * 0.5,
                scale: 0.82 + 0.18 * through(t, RISEN, STANDS - RISEN)
            }
        }
    }
}

export function hatching(at: Point, height: number, outline: Outline): DrawnEffect {
    const { wide, tall, rises } = eggOf(height, outline)
    const TEETH = 8
    const placed = (points: readonly Point[], middle: Point, turn: number, share = 1) =>
        polygon(
            points.map(({ x, y }) => ({
                x: middle.x + (x * Math.cos(turn) - y * Math.sin(turn)) * share,
                y: middle.y + (x * Math.sin(turn) + y * Math.cos(turn)) * share
            }))
        )
    // Half the shell's outline, right to left, narrower at the top.
    const half = (upper: boolean): Point[] =>
        Array.from({ length: 21 }, (_, step) => {
            const angle = (step / 20) * Math.PI * (upper ? -1 : 1)
            const narrow = upper ? 1 - 0.14 * Math.sin((step / 20) * Math.PI) : 1
            return {
                x: Math.cos(angle) * wide * narrow,
                y: Math.sin(angle) * (upper ? tall * 1.12 : tall * 0.82)
            }
        })
    const crackAt = (tooth: number): Point => ({
        x: wide * (-1 + (2 * tooth) / TEETH),
        y: tooth <= 0 || tooth >= TEETH ? 0 : (tooth % 2 === 0 ? 1 : -1) * tall * 0.13
    })
    const crack = Array.from({ length: TEETH + 1 }, (_, tooth) => crackAt(tooth))
    const whole = [...half(true), ...half(false).reverse()]
    const cap = [...half(true), ...crack]
    const bowl = half(false)
    // The bowl breaks down its middle, along a crack of its own.
    const seam = [0.13, 0.32, 0.5, 0.66, 0.82].map((share, index) => ({
        x: (index % 2 === 0 ? 1 : -1) * wide * 0.09,
        y: tall * share
    }))
    const right = [...bowl.slice(0, 11), ...[...seam].reverse(), ...crack.slice(4)]
    const left = [...bowl.slice(10), ...crack.slice(0, 5), ...seam]
    const speckles = Array.from({ length: 11 }, (_, index) => {
        const r = Math.sqrt((index + 0.6) / 11) * 0.8
        return {
            x: Math.cos(index * 2.4) * wide * r,
            y: Math.sin(index * 2.4) * tall * r * 0.9,
            r: 1.7 + (index % 3) * 0.7
        }
    })
    return {
        kind: 'drawn',
        length: HATCHED,
        paints: {
            wash: { fill: '#d8c6a2', stroke: '#7a6748', width: 1.4 },
            wide: { stroke: '#e2b84a' },
            line: { stroke: '#fff6d8' },
            glow: { fill: '#fff0b0' },
            core: { fill: '#fbf3df', stroke: '#7a6748', width: 1.8 },
            sparks: { stroke: '#5c4a2e' },
            bits: { fill: '#fbf3df', stroke: '#7a6748', width: 1.8 },
            bitsLight: { fill: '#c9a97a' }
        },
        draw(t, pen, view) {
            const laid = spring(through(t, FLY_TIME, LAID - FLY_TIME))
            const middle = { x: at.x, y: at.y - tall * 0.72 * view.rise }
            const rock = through(t, LAID, POPS - LAID)
            // Three rocks, each harder than the last, with a beat between.
            const beat = (rock * 3) % 1
            const lean =
                rock < 1 ? (0.09 + 0.1 * rock) * Math.sin(beat * Math.PI * 2) * (1 - beat * 0.4) : 0
            const popped = t >= POPS
            const out = spring(through(t, POPS, RISEN - POPS))
            const wiggle = 0.09 * Math.sin(through(t, RISEN, DOFFS - RISEN) * Math.PI * 2)
            const doff = through(t, DOFFS, 0.4 * TEMPO)
            const open = through(t, OPENS, 0.42 * TEMPO)

            // Whole, then the bowl alone, then its halves falling outward.
            let shell = ''
            if (laid > 0 && !popped) shell = placed(whole, middle, lean, laid)
            else if (popped && open === 0) shell = placed([...bowl, ...crack], middle, wiggle * 0.4)
            else if (popped && open < 1) {
                const fall = easeIn(open)
                shell = [right, left]
                    .map((part, index) => {
                        const side = index === 0 ? 1 : -1
                        const hinge = {
                            x: middle.x + side * wide * 0.55 * easeOut(open),
                            y: middle.y + tall * 0.3 * fall
                        }
                        return placed(
                            part,
                            hinge,
                            side * 1.15 * fall,
                            1 - 0.75 * easeIn(through(open, 0.55, 0.45))
                        )
                    })
                    .join('')
            }
            pen('core', shell, 1 - easeIn(through(open, 0.7, 0.3)))
            // The inside of the shell, behind the pyramid standing in it.
            const inside = popped && open < 0.25
            pen(
                'wash',
                inside
                    ? loop(
                          middle,
                          { kind: 'round', reach: wide * 0.97 },
                          { ...view, tilt: 0.24 },
                          0
                      )
                    : ''
            )
            const cracked = through(rock, 0.3, 0.68)
            const run = crack.slice(0, Math.ceil(TEETH * cracked) + 1).map(({ x, y }) => ({
                x: middle.x + x * Math.cos(lean) - y * Math.sin(lean),
                y: middle.y + x * Math.sin(lean) + y * Math.cos(lean)
            }))
            pen('sparks', cracked > 0 && !popped ? polygon(run).slice(0, -1) : '', 1, 2.2)

            // The top of the shell, worn as a hat and then tipped off.
            const hat = {
                x: middle.x + 74 * easeOut(doff),
                y:
                    middle.y -
                    rises * 1.42 * out -
                    34 * Math.sin(Math.PI * Math.min(1, doff * 1.1)) +
                    58 * easeIn(doff)
            }
            pen(
                'bits',
                popped && doff < 1
                    ? placed(
                          cap,
                          hat,
                          wiggle + 0.13 * out * (1 - doff) + 2.7 * easeOut(doff),
                          1 - 0.7 * easeIn(through(doff, 0.6, 0.4))
                      )
                    : '',
                1 - easeIn(through(doff, 0.75, 0.25))
            )
            const marks = popped ? speckles.filter(({ y }) => y > tall * 0.16) : speckles
            pen(
                'bitsLight',
                laid > 0 && open === 0
                    ? marks
                          .map(({ x, y, r }) =>
                              fx.dot(
                                  middle.x + (x * Math.cos(lean) - y * Math.sin(lean)) * laid,
                                  middle.y + (x * Math.sin(lean) + y * Math.cos(lean)) * laid,
                                  r
                              )
                          )
                          .join('')
                    : '',
                0.9
            )
            const burst = through(t, POPS, 0.36 * TEMPO)
            pen(
                'glow',
                burst > 0 && burst < 1
                    ? starPath(
                          { x: middle.x, y: middle.y - tall * 0.3 },
                          wide * (0.9 + 0.9 * easeOut(burst)),
                          wide * 0.6,
                          11,
                          0.2
                      )
                    : '',
                0.8 * (1 - burst)
            )
            const lands = through(t, STANDS, 0.36 * TEMPO)
            const ring =
                lands > 0 && lands < 1 ? loop(at, outline, view, 3 + 30 * easeOut(lands)) : ''
            pen('wide', ring, 0.5 * (1 - lands), 7)
            pen('line', ring, 1 - lands, 2.4)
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

// The pyramids an attack's blades fly from, best shot first: those with the fewest others in the way,
// then those on the same card, then the largest.
export function shooters<P extends { at: Point; near: boolean; size: number }>(
    pyramids: readonly P[],
    others: readonly Point[],
    target: Point
): P[] {
    const blocked = ({ at }: P) => {
        const dx = target.x - at.x
        const dy = target.y - at.y
        const length = Math.hypot(dx, dy) || 1
        return others.filter((other) => {
            const along = ((other.x - at.x) * dx + (other.y - at.y) * dy) / length
            const off = Math.abs((other.x - at.x) * dy - (other.y - at.y) * dx) / length
            return along > 6 && along < length - 6 && off < 17
        }).length
    }
    return pyramids.toSorted(
        (a, b) => blocked(a) - blocked(b) || Number(b.near) - Number(a.near) || b.size - a.size
    )
}

// Where each of `count` blades starts: dealt round the pyramids in turn, those from one pyramid side
// by side.
export function volley(from: readonly Point[], target: Point, count: number): Point[] {
    return Array.from({ length: from.length === 0 ? 0 : count }, (_, index) => {
        const at = from[index % from.length] ?? target
        const round = Math.floor(index / from.length)
        const side = round === 0 ? 0 : (round % 2 === 1 ? 1 : -1) * Math.ceil(round / 2) * 9
        const length = Math.hypot(target.x - at.x, target.y - at.y) || 1
        return {
            x: at.x - ((target.y - at.y) / length) * side,
            y: at.y + ((target.x - at.x) / length) * side
        }
    })
}
