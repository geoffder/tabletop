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

const {
    eased,
    easeIn,
    easeOut,
    loop,
    outlineReach,
    polygon,
    ribbon,
    round,
    sparkle,
    starPath,
    through
} = fx

// An egg on the card just laid rocks and cracks; the pyramid in it pushes up, wearing the top of the
// shell for a hat, tips it off, and the rest of the shell falls open round it as it steps down.
const LAID = FLY_TIME + 0.12 * TEMPO
const POPS = LAID + 0.46 * TEMPO
const RISEN = POPS + 0.24 * TEMPO
const DOFFS = RISEN + 0.14 * TEMPO
const OPENS = DOFFS + 0.16 * TEMPO
const STANDS = OPENS + 0.26 * TEMPO
const HATCHED = OPENS + 0.55 * TEMPO

// An eggshell lit from the upper left, its inside in shade.
const SHELL = {
    round: { x: 0.34, y: 0.26, r: 0.85 },
    stops: [
        [0, '#fffdf6'],
        [0.45, '#f8ecd2'],
        [0.8, '#dcc49a'],
        [1, '#b39768']
    ]
} as const
const SHELL_EDGE = '#6b5736'
const EGG = fx.kit({
    inside: {
        fill: {
            angle: 90,
            stops: [
                [0, '#8d7348'],
                [1, '#d9c295']
            ]
        },
        stroke: SHELL_EDGE,
        width: 1.4,
        under: true
    },
    burst: {
        fill: {
            round: { x: 0.5, y: 0.5, r: 0.5 },
            stops: [
                [0, 'rgba(255, 250, 214, 1)'],
                [0.6, 'rgba(255, 222, 120, 0.85)'],
                [1, 'rgba(255, 190, 60, 0.2)']
            ]
        }
    },
    shell: { fill: SHELL, stroke: SHELL_EDGE, width: 1.8 },
    speckles: { fill: 'rgba(150, 112, 62, 0.75)' },
    shine: { fill: 'rgba(255, 255, 255, 0.8)' },
    crack: { stroke: '#4a3818', width: 2.2 },
    hat: { fill: SHELL, stroke: SHELL_EDGE, width: 1.8 }
})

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
            wide: { stroke: '#e2b84a' },
            line: { stroke: '#fff6d8' }
        },
        inks: EGG.inks,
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
            pen(EGG.at('shell'), shell, 1 - easeIn(through(open, 0.7, 0.3)))
            // The inside of the shell, behind the pyramid standing in it.
            const inside = popped && open < 0.25
            pen(
                EGG.at('inside'),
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
            pen(EGG.at('crack'), cracked > 0 && !popped ? polygon(run).slice(0, -1) : '', 1, 2.2)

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
                EGG.at('hat'),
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
                EGG.at('speckles'),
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
                EGG.at('burst'),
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
            // The light on the shell, while it is whole.
            const shine = Array.from({ length: 14 }, (_, step) => {
                const angle = (step / 14) * Math.PI * 2
                return {
                    x: -wide * 0.42 + Math.cos(angle) * wide * 0.15,
                    y: -tall * 0.48 + Math.sin(angle) * tall * 0.2
                }
            })
            pen(
                EGG.at('shine'),
                laid > 0 && !popped ? placed(shine, middle, lean + 0.35, laid) : ''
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
    const plumage = fx.kit({
        flight: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#ffffff'],
                    [0.55, '#e3e8f2'],
                    [1, '#a9b4cb']
                ]
            },
            stroke: '#3a4258',
            width: 1.2
        },
        quills: { stroke: 'rgba(70, 82, 112, 0.5)', width: 0.9 },
        covert: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#ffffff'],
                    [1, '#d3dbea']
                ]
            },
            stroke: '#4a5470',
            width: 1
        },
        shoulder: { fill: color, stroke: '#2a2a36', width: 1 },
        edge: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#ffffff'],
                    [1, '#ccd5e6']
                ]
            },
            stroke: '#3a4258',
            width: 1.2
        },
        shed: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#ffffff'],
                    [1, '#cfd7e6']
                ]
            },
            stroke: '#6a7288',
            width: 0.9
        }
    })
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
        paints: { wide: { stroke: color }, line: { stroke: '#ffffff' } },
        inks: plumage.inks,
        draw(t, pen, view) {
            const v = eased(through(t, 0, MOVE_TIME))
            const here = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }
            const open =
                easeOut(through(t, 0, OPEN)) *
                (1 - easeIn(through(t, MOVE_TIME + 0.05 * TEMPO, FOLD)))
            const beat = Math.sin(t * 25) * 0.42
            // Three rows a wing: long flight feathers, those over them, and small ones in the ace's
            // colour at the shoulder, the wing's leading edge above them all.
            const rows = { flight: '', quills: '', covert: '', shoulder: '', edge: '' }
            if (open > 0.03) {
                for (const side of [-1, 1]) {
                    const root = { x: here.x + side * half * 0.84, y: here.y - 8 }
                    const way = (turn: number) => (side === 1 ? turn : Math.PI - turn)
                    const along = (turn: number, far: number) => ({
                        x: root.x + Math.cos(way(turn)) * far,
                        y: root.y + Math.sin(way(turn)) * far
                    })
                    const lift = -1.12 + beat
                    for (let index = 0; index < 8; index++) {
                        const share = index / 7
                        const from = along(lift, (1 - share) * 34 * open)
                        const turn = lift + 0.08 + share * (1.5 - beat * 0.5)
                        const long = (86 - share * 34) * open
                        rows.flight += feather(from, way(turn), long, 9.5)
                        const tip = {
                            x: from.x + Math.cos(way(turn)) * long * 0.86,
                            y: from.y + Math.sin(way(turn)) * long * 0.86
                        }
                        rows.quills += `M${round(from.x)} ${round(from.y)}L${round(tip.x)} ${round(tip.y)}`
                        if (index < 7)
                            rows.covert += feather(from, way(turn + 0.07), long * 0.6, 8.5)
                        if (index < 6)
                            rows.shoulder += feather(from, way(turn + 0.14), long * 0.34, 7.5)
                    }
                    const edge = Array.from({ length: 9 }, (_, step) =>
                        along(
                            lift - 0.1 * Math.sin((step / 8) * Math.PI),
                            (1 - step / 8) * 46 * open
                        )
                    )
                    rows.edge += ribbon([...edge].reverse(), 13 * open)
                }
            }
            for (const name of ['flight', 'quills', 'covert', 'shoulder', 'edge'] as const) {
                pen(plumage.at(name), rows[name])
            }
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
            pen(plumage.at('shed'), shed)
            const land = through(t, MOVE_TIME * 0.95, 0.42 * TEMPO)
            const gust = land > 0 && land < 1 ? loop(to, outline, view, 4 + 40 * easeOut(land)) : ''
            pen('wide', gust, 0.5 * (1 - land), 8)
            pen('line', gust, 1 - land, 2.4)
        }
    }
}

const BURN = {
    outer: {
        angle: 90,
        stops: [
            [0, '#ffb52e'],
            [0.5, '#ff6a1c'],
            [1, '#d92a10']
        ]
    },
    inner: {
        angle: 90,
        stops: [
            [0, '#fff3a6'],
            [1, '#ffb01f']
        ]
    }
} as const
const ENGINE = fx.kit({
    smoke: { fill: '#d3cec6', stroke: 'rgba(112, 106, 118, 0.7)', width: 1, under: true },
    smokeLit: { fill: '#f6f3ee', under: true },
    pool: {
        fill: {
            round: { x: 0.5, y: 0.5, r: 0.5 },
            stops: [
                [0, '#fff6b8'],
                [0.45, '#ff9a24'],
                [1, '#d92a10']
            ]
        },
        stroke: '#8f2408',
        width: 1,
        under: true
    },
    poolInner: {
        fill: {
            round: { x: 0.5, y: 0.5, r: 0.5 },
            stops: [
                [0, '#fffdea'],
                [1, '#ffca3a']
            ]
        },
        under: true
    },
    outerUnder: { fill: BURN.outer, stroke: '#8f2408', width: 1.1, under: true },
    innerUnder: { fill: BURN.inner, under: true },
    outer: { fill: BURN.outer, stroke: '#8f2408', width: 1.1 },
    inner: { fill: BURN.inner },
    heart: { fill: '#fffef0' }
})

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
        paints: {},
        inks: ENGINE.inks,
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
            pen(ENGINE.at('outer'), facing ? outer : '')
            pen(ENGINE.at('inner'), facing ? inner : '')
            pen(ENGINE.at('heart'), facing ? flame(width * 0.65, width * 0.17) : '')
            pen(ENGINE.at('outerUnder'), facing ? '' : outer)
            pen(ENGINE.at('pool'), pool(1.25))
            pen(ENGINE.at('innerUnder'), facing ? '' : inner)
            pen(ENGINE.at('poolInner'), pool(0.92) + pool(0.55))
            // Puffs left along the way, spreading as they thin.
            let puffs = ''
            let lit = ''
            const puff = (x: number, y: number, size: number) => {
                puffs += fx.dot(x, y, size)
                lit += fx.dot(x - size * 0.09, y - size * 0.12, size * 0.84)
            }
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
                puff(place.x + spread * 13, Math.min(place.y, then.over.y + 6) - 9 * age, r)
            }
            // Smoke rolling out over the table as it leaves, and as it lands.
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
                    puff(
                        at.x + Math.cos(angle) * out,
                        at.y + Math.sin(angle) * out * view.tilt,
                        width *
                            (0.13 + 0.03 * (index % 3)) *
                            (1 - easeIn(age)) *
                            Math.min(1, age * 8)
                    )
                }
            }
            pen(ENGINE.at('smoke'), puffs)
            pen(ENGINE.at('smokeLit'), lit)
        }
    }
}

const LAURELS = fx.kit({
    glow: { fill: 'rgba(255, 226, 122, 0.45)' },
    shade: { stroke: '#8a5608', width: 9 },
    gold: { stroke: '#f3bd33', width: 6.4 },
    shine: { stroke: '#fff3b8', width: 2 },
    glints: { fill: '#fffbe8', stroke: '#a87608', width: 1.1 },
    stars: { fill: '#e79a12', stroke: '#7a4806', width: 1.5 },
    starsLit: { fill: '#ffe877', stroke: '#7a4806', width: 0.7 }
})

// The three cards of a power block light one after another, a star over each.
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
        paints: {},
        inks: LAURELS.inks,
        draw(t, pen, view) {
            let rings = ''
            let glow = ''
            let light = ''
            const stars = { lit: '', shaded: '' }
            const gone = through(t, end + HOLD * 0.55, HOLD * 0.45)
            cards.forEach(({ at, outline }, index) => {
                const lit = through(t, start + index * STEP, 0.3 * TEMPO)
                if (lit <= 0) return
                rings += loop(at, outline, view, 3 + 16 * (1 - easeOut(lit)))
                if (lit < 1) glow += loop(at, outline, view, 0)
                // A star pops up over each card as it lights.
                const up = spring(through(t, start + index * STEP + 0.06 * TEMPO, 0.34 * TEMPO))
                const cut = fx.cutStar(
                    { x: at.x, y: at.y - (16 + 34 * up) },
                    27 * up * (1 - 0.7 * easeIn(gone)),
                    11 * up,
                    5,
                    -Math.PI / 2 + 0.12 * Math.sin(t * 7 + index)
                )
                stars.lit += cut.lit
                stars.shaded += cut.shaded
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
            pen(LAURELS.at('shade'), rings, 1 - gone)
            pen(LAURELS.at('gold'), rings, 1 - gone)
            pen(LAURELS.at('shine'), rings, 1 - gone)
            pen(LAURELS.at('glow'), glow)
            pen(LAURELS.at('glints'), light)
            pen(LAURELS.at('stars'), stars.shaded, 1 - gone)
            pen(LAURELS.at('starsLit'), stars.lit, 1 - gone)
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
