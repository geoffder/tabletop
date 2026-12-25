import type { Point } from '@tabletop/common'
import {
    type BoardView,
    type DrawnEffect,
    fx,
    GATE_TIME,
    MOVE_TIME,
    type Outline,
    TEMPO
} from '@tabletop/card-territory-ui'
import { crescentMoon, drop, GOLD_BAR, GOLD_EDGE, onTable } from './parts.js'

// The flavours of the powers under the sky's cards, and of the Gateway.

const {
    band,
    cutStar,
    dot,
    eased,
    easeIn,
    easeOut,
    kit,
    loop,
    outlineReach,
    polygon,
    polyline,
    ribbon,
    sparkle,
    swell,
    through
} = fx

const halo = (color: string, strength = 0.8) =>
    ({
        round: { x: 0.5, y: 0.5, r: 0.5 },
        stops: [
            [0, `rgba(${color}, ${strength})`],
            [0.5, `rgba(${color}, ${strength * 0.35})`],
            [1, `rgba(${color}, 0)`]
        ]
    }) as const

// Silver lit from the upper left, for a moon.
const MOONLIGHT = {
    round: { x: 0.3, y: 0.28, r: 0.85 },
    stops: [
        [0, '#ffffff'],
        [0.45, '#f6ecc0'],
        [1, '#b79a4c']
    ]
} as const

// The Star: a great cut star opens over the minion among seven small ones, as on its card, and a star
// falls from it to the hand for each card drawn.
export function star(at: Point, base: Point, outline: Outline, count: number): DrawnEffect {
    const OPEN = 0.3 * TEMPO
    const FALL = 0.58 * TEMPO
    const GAP = 0.09 * TEMPO
    const length = OPEN + (count - 1) * GAP + FALL + 0.15 * TEMPO
    const EDGE = '#7a4f08'
    const { inks, at: part } = kit({
        ring: { stroke: 'rgba(111, 180, 255, 0.5)', width: 7, under: true },
        ringLight: { stroke: '#eaf4ff', width: 2.2, under: true },
        glow: { fill: halo('150, 200, 255', 0.9) },
        small: { fill: '#c9dcff', stroke: '#3f5c94', width: 0.8 },
        smallLit: { fill: '#ffffff' },
        trails: { fill: 'rgba(255, 232, 150, 0.75)' },
        shaded: { fill: '#e09a16', stroke: EDGE, width: 1.2 },
        lit: { fill: '#ffeb8a', stroke: EDGE, width: 0.6 },
        fallShaded: { fill: '#e8a922', stroke: EDGE, width: 1.1 },
        fallLit: { fill: '#fff6c0', stroke: EDGE, width: 0.5 },
        heart: { fill: '#ffffff' }
    })
    return {
        kind: 'drawn',
        length,
        paints: {},
        inks,
        draw(t, pen, view) {
            const open = easeOut(through(t, 0, OPEN))
            const gone = through(t, length - 0.3 * TEMPO, 0.3 * TEMPO)
            const top = { x: at.x, y: at.y - 46 }
            const size = (52 + 2.5 * Math.sin(t * 20)) * open * (1 - easeIn(gone))
            const great = cutStar(top, size, size * 0.3, 8, -Math.PI / 2)
            pen(part('shaded'), great.shaded)
            pen(part('lit'), great.lit)
            pen(part('heart'), size > 4 ? dot(top.x, top.y, size * 0.1) : '')
            pen(part('glow'), size > 4 ? dot(top.x, top.y, size * 1.7) : '')
            let small = ''
            let smallLit = ''
            for (let index = 0; index < 7; index++) {
                const shown =
                    easeOut(through(t, OPEN * 0.4 + index * 0.03 * TEMPO, 0.24 * TEMPO)) *
                    (1 - gone)
                const angle = -Math.PI / 2 + (index - 3) * 0.5 + (index % 2 ? 0.1 : 0)
                const out = 82 + 16 * (index % 2)
                const cut = cutStar(
                    { x: top.x + Math.cos(angle) * out, y: top.y + Math.sin(angle) * out * 0.75 },
                    (11 + 2 * Math.sin(t * 15 + index * 2)) * shown,
                    3.6 * shown,
                    8,
                    -Math.PI / 2
                )
                small += cut.shaded
                smallLit += cut.lit
            }
            pen(part('small'), small)
            pen(part('smallLit'), smallLit)
            const falls = { trails: '', fallShaded: '', fallLit: '' }
            for (let index = 0; index < count; index++) {
                const v = through(t, OPEN * 0.7 + index * GAP, FALL)
                if (v <= 0 || v >= 1) continue
                const side = (index - (count - 1) / 2) * 84
                const place = (u: number) => ({
                    x: top.x + side * easeOut(u),
                    y: top.y - 60 * swell(Math.min(1, u * 1.5)) + 320 * easeIn(u)
                })
                const here = place(v)
                falls.trails += ribbon(
                    Array.from({ length: 9 }, (_, lag) => place(Math.max(0, v - lag * 0.032))),
                    13
                )
                const cut = cutStar(here, 19 * (1 - 0.25 * v), 8, 5, -Math.PI / 2 + v * 5)
                falls.fallShaded += cut.shaded
                falls.fallLit += cut.lit
            }
            for (const name of ['trails', 'fallShaded', 'fallLit'] as const)
                pen(part(name), falls[name])
            const spread = through(t, 0, 0.5 * TEMPO)
            const ring = spread < 1 ? loop(base, outline, view, 4 + 30 * easeOut(spread)) : ''
            pen(part('ring'), ring, 1 - spread)
            pen(part('ringLight'), ring, 1 - spread)
        }
    }
}

// The High Priestess: her two pillars, one dark and one light, rise either side of the minion with her
// veil hung between them, and the moon over it.
export function highPriestess(base: Point, tip: Point, outline: Outline): DrawnEffect {
    const RISE = 0.36 * TEMPO
    const length = 1.25 * TEMPO
    const reach = outlineReach(outline) + 42
    const { inks, at: part } = kit({
        pool: { fill: halo('92, 150, 235', 0.75), under: true },
        veil: {
            fill: {
                angle: 90,
                stops: [
                    [0, 'rgba(38, 74, 168, 0.92)'],
                    [0.7, 'rgba(66, 116, 214, 0.72)'],
                    [1, 'rgba(120, 170, 245, 0.35)']
                ]
            },
            stroke: 'rgba(16, 30, 84, 0.8)',
            width: 1.2,
            under: true
        },
        folds: { stroke: 'rgba(190, 214, 255, 0.45)', width: 1.6, under: true },
        fruit: { fill: '#e0533d', stroke: '#5c120c', width: 0.9, under: true },
        rod: { fill: GOLD_BAR, stroke: GOLD_EDGE, width: 1.2 },
        dark: {
            fill: {
                angle: 0,
                stops: [
                    [0, '#14141c'],
                    [0.3, '#5b5d70'],
                    [0.55, '#2b2c38'],
                    [1, '#08080c']
                ]
            },
            stroke: '#050508',
            width: 1.4
        },
        light: {
            fill: {
                angle: 0,
                stops: [
                    [0, '#b9b3a2'],
                    [0.3, '#ffffff'],
                    [0.6, '#ece6d6'],
                    [1, '#968f7c']
                ]
            },
            stroke: '#4a4638',
            width: 1.4
        },
        darkCap: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#6b6d82'],
                    [1, '#17171f']
                ]
            },
            stroke: '#050508',
            width: 1.3
        },
        lightCap: {
            fill: {
                angle: 90,
                stops: [
                    [0, '#ffffff'],
                    [1, '#b5ae9b']
                ]
            },
            stroke: '#4a4638',
            width: 1.3
        },
        letters: { stroke: '#e8b53a', width: 2.4 },
        halo: { fill: halo('190, 216, 255', 0.95) },
        moon: { fill: MOONLIGHT, stroke: '#7d6428', width: 1.3 }
    })
    return {
        kind: 'drawn',
        length,
        paints: {},
        inks,
        draw(t, pen, view) {
            const up = easeOut(through(t, 0, RISE))
            const gone = through(t, length - 0.26 * TEMPO, 0.26 * TEMPO)
            const visible = up > 0.03 && gone < 1
            const tall = Math.max(120, base.y - tip.y + 50) * up
            const foot = base.y + 5
            const ink = (name: Parameters<typeof part>[0], d: string, share = 1) =>
                pen(part(name), visible ? d : '', share * (1 - gone))
            const box = (x: number, half: number, from: number, to: number, flare = 0) =>
                polygon([
                    { x: x - half - flare, y: foot - from },
                    { x: x - half, y: foot - to },
                    { x: x + half, y: foot - to },
                    { x: x + half + flare, y: foot - from }
                ])
            for (const [x, shaft, cap] of [
                [base.x - reach, 'dark', 'darkCap'],
                [base.x + reach, 'light', 'lightCap']
            ] as const) {
                ink(shaft, box(x, 10.5, 6, Math.max(6, tall - 11), 1.5))
                // A stepped foot, and a capital opening like a lotus.
                const crown = tall - 12
                const petals = [-1, 1].map((side) =>
                    polygon([
                        { x, y: foot - crown },
                        { x: x + side * 11, y: foot - crown },
                        { x: x + side * 19, y: foot - tall },
                        { x, y: foot - tall }
                    ])
                )
                ink(
                    cap,
                    box(x, 16, 0, 4.5) +
                        box(x, 13, 4.5, 9) +
                        petals.join('') +
                        box(x, 20, tall, tall + 4.5)
                )
            }
            // B and J, for Boaz and Jachin, as on her pillars.
            const written = through(t, RISE * 0.8, 0.16 * TEMPO)
            const mid = foot - tall * 0.52
            const b = base.x - reach - 3
            const j = base.x + reach
            ink(
                'letters',
                polyline([
                    { x: b, y: mid + 8 },
                    { x: b, y: mid - 8 },
                    { x: b + 5, y: mid - 7 },
                    { x: b + 6, y: mid - 3.5 },
                    { x: b, y: mid - 0.5 },
                    { x: b + 6.5, y: mid + 2 },
                    { x: b + 6, y: mid + 7 },
                    { x: b, y: mid + 8 }
                ]) +
                    polyline([
                        { x: j - 1, y: mid - 8 },
                        { x: j + 4, y: mid - 8 },
                        { x: j + 3, y: mid + 4.5 },
                        { x: j, y: mid + 8 },
                        { x: j - 4, y: mid + 5 }
                    ]),
                written
            )
            // The veil falls from a rod between them, its hem swaying.
            const hung = easeOut(through(t, RISE * 0.55, 0.3 * TEMPO))
            const rail = foot - tall + 13
            const inside = reach - 10
            const fall = (foot - 4 - rail) * hung
            const hem = Array.from({ length: 25 }, (_, step) => {
                const share = step / 24
                return {
                    x: base.x - inside + share * inside * 2,
                    y: rail + fall + 4 * Math.sin(share * 19 + t * 6)
                }
            })
            ink(
                'rod',
                polygon([
                    { x: base.x - inside, y: rail - 2.6 },
                    { x: base.x + inside, y: rail - 2.6 },
                    { x: base.x + inside, y: rail + 2.6 },
                    { x: base.x - inside, y: rail + 2.6 }
                ])
            )
            ink(
                'veil',
                hung > 0
                    ? polygon([
                          { x: base.x - inside, y: rail },
                          { x: base.x + inside, y: rail },
                          ...hem.toReversed()
                      ])
                    : ''
            )
            ink(
                'folds',
                hung > 0
                    ? [3, 7, 11, 15, 19]
                          .map((step) =>
                              polyline([
                                  { x: hem[step + 1]?.x ?? base.x, y: rail + 3 },
                                  hem[step + 1] ?? base
                              ])
                          )
                          .join('')
                    : ''
            )
            ink(
                'fruit',
                [-0.62, 0, 0.62]
                    .flatMap((share) =>
                        [0.3, 0.68].map((low, row) => ({
                            x: base.x + (share + (row ? 0.31 : 0)) * inside * 0.95,
                            y: rail + fall * low
                        }))
                    )
                    .filter(({ x }) => Math.abs(x - base.x) < inside - 6)
                    .map(({ x, y }) => dot(x, y, 4.2 * hung))
                    .join('')
            )
            const moon = easeOut(through(t, RISE * 0.7, 0.36 * TEMPO))
            const sky = { x: base.x, y: foot - tall - 8 - 26 * moon }
            ink('halo', moon > 0 ? dot(sky.x, sky.y, 52 * moon) : '')
            ink('moon', moon > 0 ? crescentMoon(sky, 25 * moon, -Math.PI / 2) : '')
            ink('pool', loop(base, { kind: 'round', reach: reach + 34 }, view, 0), up)
        }
    }
}

// The Moon: the card and all on it cross under a moon shedding drops of light, as on its card, and
// silver rings spread where they come down.
export function moon(
    from: Point,
    to: Point,
    fromOutline: Outline,
    toOutline: Outline
): DrawnEffect {
    const AFTER = 0.68 * TEMPO
    const { inks, at: part } = kit({
        left: { fill: 'rgba(170, 200, 255, 0.6)', under: true },
        rings: { stroke: 'rgba(140, 172, 240, 0.6)', width: 8, under: true },
        ringsLight: { stroke: '#f4f8ff', width: 2.6, under: true },
        sheen: { fill: 'rgba(222, 234, 255, 0.3)', under: true },
        halo: { fill: halo('205, 222, 255', 0.6) },
        rays: { fill: 'rgba(255, 244, 196, 0.85)' },
        moon: { fill: MOONLIGHT, stroke: '#7d6428', width: 1.6 },
        crater: { fill: 'rgba(150, 120, 50, 0.35)' },
        dew: { fill: '#e9b83a', stroke: '#7a4f08', width: 0.9 },
        dewLit: { fill: '#fff6cf' },
        motes: { fill: '#ffffff' }
    })
    return {
        kind: 'drawn',
        length: MOVE_TIME + AFTER,
        paints: {},
        inks,
        draw(t, pen, view) {
            const v = eased(through(t, 0, MOVE_TIME))
            const here = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }
            const gone = through(t, MOVE_TIME + 0.36 * TEMPO, AFTER - 0.36 * TEMPO)
            const up = easeOut(through(t, 0, MOVE_TIME * 0.55))
            const sky = { x: here.x, y: here.y - 158 * up }
            const visible = up > 0 && gone < 1
            const ink = (name: Parameters<typeof part>[0], d: string, share = 1) =>
                pen(part(name), visible ? d : '', share * (1 - gone))
            const r = 34 * up
            ink('halo', dot(sky.x, sky.y, r * 2.5))
            ink(
                'rays',
                Array.from({ length: 12 }, (_, index) => {
                    const angle = (index / 12) * Math.PI * 2 + t * 0.6
                    const long = index % 2 === 0 ? 1.62 : 1.38
                    const place = (radius: number, turn: number) => ({
                        x: sky.x + Math.cos(turn) * radius * r,
                        y: sky.y + Math.sin(turn) * radius * r
                    })
                    return polygon([
                        place(1.12, angle - 0.09),
                        place(long, angle),
                        place(1.12, angle + 0.09)
                    ])
                }).join('')
            )
            ink('moon', crescentMoon(sky, r, -0.2))
            ink(
                'crater',
                dot(sky.x - r * 0.62, sky.y + r * 0.42, r * 0.12) +
                    dot(sky.x - r * 0.72, sky.y - r * 0.2, r * 0.09)
            )
            ink('sheen', loop(here, toOutline, view, 0), up)
            // Drops of light falling from it to the card.
            let dew = ''
            let lit = ''
            for (let index = 0; index < 12 && visible; index++) {
                const u = (t * 1.9 + index * 0.293) % 1
                const x = sky.x + (((index * 0.618) % 1) - 0.5) * 92
                const y = sky.y + r * 0.9 + u * Math.max(20, here.y - sky.y - r * 0.9)
                const size = 6.6 * swell(u) * up
                dew += drop({ x, y }, size)
                lit += dot(x - size * 0.14, y + size * 0.2, size * 0.2)
            }
            ink('dew', dew)
            ink('dewLit', lit)
            const leave = through(t, 0, MOVE_TIME)
            pen(part('left'), leave < 1 ? loop(from, fromOutline, view, 4) : '', 1 - leave)
            let rings = ''
            let fade = 0
            for (const delay of [0, 0.12, 0.24]) {
                const u = (t - MOVE_TIME * 0.92 - delay * TEMPO) / (0.42 * TEMPO)
                if (u <= 0 || u >= 1) continue
                rings += loop(to, toOutline, view, 3 + 36 * easeOut(u))
                fade = Math.max(fade, 1 - u)
            }
            pen(part('rings'), rings, fade)
            pen(part('ringsLight'), rings, fade)
            let motes = ''
            for (let index = 0; index < 14; index++) {
                const along = (index + 0.5) / 14
                const u = through(t, along * MOVE_TIME, 0.55 * TEMPO)
                if (u <= 0 || u >= 1) continue
                const x =
                    from.x + (to.x - from.x) * eased(along) + (((index * 0.618) % 1) - 0.5) * 90
                const y =
                    from.y +
                    (to.y - from.y) * eased(along) +
                    (((index * 0.37) % 1) - 0.5) * 60 * view.tilt
                motes += sparkle(x, y - 26 * u * view.rise, (7 + (index % 3) * 3) * swell(u))
            }
            pen(part('motes'), motes)
        }
    }
}

// The Gateway: a gilded gate opens under the minion and another where it goes, a whirlpool of light in
// each and a shaft of it standing over them.
export function gateway(
    from: Point,
    to: Point,
    fromOutline: Outline,
    toOutline: Outline
): DrawnEffect {
    const length = GATE_TIME + 0.35 * TEMPO
    const floor = {
        fill: {
            round: { x: 0.5, y: 0.5, r: 0.5 },
            stops: [
                [0, '#eafffb'],
                [0.22, '#5fe0d0'],
                [0.6, '#12706f'],
                [1, '#04232c']
            ] as const
        },
        under: true
    }
    const column = {
        fill: {
            angle: 90,
            stops: [
                [0, 'rgba(120, 240, 224, 0)'],
                [0.55, 'rgba(120, 240, 224, 0.3)'],
                [1, 'rgba(206, 255, 246, 0.7)']
            ] as const
        }
    }
    const { inks, at: part } = kit({
        glow: { fill: 'rgba(64, 214, 200, 0.3)', under: true },
        floorHere: floor,
        floorThere: floor,
        whirl: { fill: 'rgba(214, 255, 248, 0.75)', under: true },
        depth: { fill: '#6b410a', stroke: GOLD_EDGE, width: 1, under: true },
        rim: {
            fill: {
                angle: 55,
                stops: [
                    [0, '#fff0a8'],
                    [0.4, '#eebb35'],
                    [1, '#93590c']
                ]
            },
            stroke: GOLD_EDGE,
            width: 1.4,
            under: true
        },
        runes: { stroke: '#127a74', width: 2.2, under: true },
        shaftHere: column,
        shaftThere: column,
        rays: { fill: 'rgba(240, 255, 252, 0.85)' }
    })
    return {
        kind: 'drawn',
        length,
        paints: {},
        inks,
        draw(t, pen, view: BoardView) {
            const drawn = { glow: '', whirl: '', depth: '', rim: '', runes: '', rays: '' }
            for (const [at, outline, opens, shuts, ground, shaft] of [
                [from, fromOutline, 0, GATE_TIME * 0.5, 'floorHere', 'shaftHere'],
                [to, toOutline, GATE_TIME * 0.3, GATE_TIME, 'floorThere', 'shaftThere']
            ] as const) {
                const open = easeOut(through(t, opens, 0.22 * TEMPO))
                const shut = easeIn(through(t, shuts, 0.3 * TEMPO))
                const wide = open * (1 - shut)
                if (wide <= 0.03) {
                    pen(part(ground), '')
                    pen(part(shaft), '')
                    continue
                }
                const r = (outlineReach(outline) * 1.35 + 20) * wide
                pen(part(ground), band(at, r, 0, view))
                drawn.glow += band(at, r * 1.5, r, view)
                drawn.depth += band(
                    { x: at.x, y: at.y + 5 * view.rise + 1 },
                    r * 1.19,
                    r * 0.97,
                    view
                )
                drawn.rim += band(at, r * 1.19, r * 0.97, view)
                for (let arm = 0; arm < 4; arm++) {
                    drawn.whirl += ribbon(
                        Array.from({ length: 16 }, (_, step) => {
                            const along = step / 15
                            return onTable(
                                at,
                                r * 0.94 * (1 - along * 0.88),
                                (arm / 4) * Math.PI * 2 + along * 3.6 + t * 9,
                                view
                            )
                        }),
                        8 * wide
                    )
                }
                for (let index = 0; index < 12; index++) {
                    const angle = (index / 12) * Math.PI * 2 - t * 1.6
                    drawn.runes += polyline(
                        index % 2 === 0
                            ? [
                                  onTable(at, r * 1.03, angle, view),
                                  onTable(at, r * 1.13, angle, view)
                              ]
                            : [
                                  onTable(at, r * 1.03, angle - 0.05, view),
                                  onTable(at, r * 1.12, angle, view),
                                  onTable(at, r * 1.03, angle + 0.05, view)
                              ]
                    )
                }
                const tall = 138 * wide
                pen(
                    part(shaft),
                    polygon([
                        { x: at.x - r * 0.94, y: at.y },
                        { x: at.x - r * 0.72, y: at.y - tall },
                        { x: at.x + r * 0.72, y: at.y - tall },
                        { x: at.x + r * 0.94, y: at.y },
                        ...Array.from({ length: 11 }, (_, step) =>
                            onTable(at, r * 0.94, ((step + 1) / 12) * Math.PI, view)
                        )
                    ])
                )
                for (let index = 0; index < 11; index++) {
                    const u = (t * 2.2 + index * 0.31) % 1
                    const x = at.x + (((index * 0.618) % 1) - 0.5) * r * 1.6
                    const y = at.y - u * tall
                    drawn.rays += ribbon(
                        [
                            { x, y: y - 26 * swell(u) },
                            { x, y: y - 13 * swell(u) },
                            { x, y }
                        ],
                        3.6 * swell(u)
                    )
                }
            }
            for (const name of ['glow', 'whirl', 'depth', 'rim', 'runes', 'rays'] as const)
                pen(part(name), drawn[name])
        }
    }
}
