import type { Point } from '@tabletop/common'
import {
    type BoardView,
    type DrawnEffect,
    FLY_TIME,
    fx,
    GATE_TIME,
    LAND_TIME,
    MOVE_TIME,
    type Outline,
    TEMPO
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

// A small upright card, `size` tall.
function cardShape(at: Point, size: number, turn: number): string {
    if (size <= 0.5) return ''
    const w = size * 0.3
    const h = size * 0.5
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    return polygon(
        [
            [-w, -h],
            [w, -h],
            [w, h],
            [-w, h]
        ].map(([x = 0, y = 0]) => ({ x: at.x + x * cos - y * sin, y: at.y + x * sin + y * cos }))
    )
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

// The Tower: lightning out of the sky onto the card, forking as it strikes, and the stones thrown.
const BOLT = 0.13 * TEMPO
export function tower(at: Point, outline: Outline): DrawnEffect {
    const AFTER = 0.75 * TEMPO
    const reach = outlineReach(outline)
    const random = fx.seeded(Math.round(at.x * 7 + at.y * 13) + 41)
    const forked = (from: Point, to: Point, steps: number, wild: number): Point[] =>
        Array.from({ length: steps + 1 }, (_, step) => {
            const along = step / steps
            const off = step === 0 || step === steps ? 0 : (random() - 0.5) * wild
            return {
                x: from.x + (to.x - from.x) * along + off,
                y: from.y + (to.y - from.y) * along
            }
        })
    const sky = { x: at.x + 46, y: at.y - 330 }
    const bolts = [forked(sky, at, 9, 62), forked({ x: at.x - 30, y: at.y - 330 }, at, 9, 70)]
    const forks = bolts.map((bolt) =>
        [3, 5, 6].map((joint, index) => {
            const from = bolt[joint] ?? at
            const side = index % 2 === 0 ? 1 : -1
            return forked(from, { x: from.x + side * (46 + 20 * random()), y: from.y + 62 }, 4, 26)
        })
    )
    const stones = Array.from({ length: 14 }, () => ({
        angle: random() * Math.PI * 2,
        far: 34 + 74 * random(),
        up: 60 + 90 * random(),
        size: 6 + 8 * random(),
        turn: random() * 6
    }))
    return {
        kind: 'drawn',
        length: BOLT + AFTER,
        lead: BOLT,
        paints: {
            wash: { fill: '#ffd34d' },
            wide: { stroke: '#ff8a1f' },
            line: { stroke: '#fff3c0' },
            glow: { fill: '#ffdf6b' },
            core: { stroke: '#ffc928', width: 13 },
            sparks: { stroke: '#fffdf0', width: 5 },
            bits: { fill: '#6d6674', stroke: '#1d1a22', width: 1 },
            bitsLight: { fill: '#ff9b2e', stroke: '#7a2b05', width: 0.8 }
        },
        draw(t, pen, view) {
            // Down in a flash, then twice more, each fainter, by another way.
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
            const ring = lit ? loop(at, outline, view, 6 + 52 * easeOut(u)) : ''
            pen('wide', ring, 0.6 * (1 - u), 9)
            pen('line', ring, 1 - u, 3)
            let stone = ''
            let flame = ''
            const v = after / AFTER
            if (v > 0 && v < 1) {
                stones.forEach(({ angle, far, up, size, turn }, index) => {
                    const from = onTable(at, reach * 0.25 + far * easeOut(v), angle, view)
                    const high = Math.max(0, up * 4 * v * (1 - v * 1.15)) * view.rise
                    const place = { x: from.x, y: from.y - high }
                    const shrink = size * (1 - through(v, 0.75, 0.25))
                    if (index % 3 === 0) flame += dot(place.x, place.y, shrink * 0.8)
                    else {
                        stone += polygon(
                            [0, 1, 2, 3, 4].map((corner) => {
                                const a = turn + v * 7 + (corner / 5) * Math.PI * 2
                                const r = shrink * (corner % 2 ? 0.8 : 1.1)
                                return {
                                    x: place.x + r * Math.cos(a),
                                    y: place.y + r * Math.sin(a)
                                }
                            })
                        )
                    }
                })
            }
            pen('bits', stone)
            pen('bitsLight', flame)
        }
    }
}

// The Emperor's demand, over his attack: as many cards as he asks for are pulled out of the pyramid
// struck and drawn to his own, under a crown.
export function levy(from: Point, to: Point, count: number, start: number): DrawnEffect {
    const EACH = 0.5 * TEMPO
    const GAP = 0.1 * TEMPO
    const CROWN = 0.4 * TEMPO
    const arrive = start + (count - 1) * GAP + EACH
    const crown = (at: Point, size: number): string => {
        const teeth = [-1, -0.62, -0.5, 0, 0.5, 0.62, 1]
        const tops = [-0.55, 0.05, 0, -0.85, 0, 0.05, -0.55]
        return polygon([
            { x: at.x - size * 0.8, y: at.y + size * 0.55 },
            ...teeth.map((x, index) => ({
                x: at.x + x * size,
                y: at.y + (tops[index] ?? 0) * size
            })),
            { x: at.x + size * 0.8, y: at.y + size * 0.55 }
        ])
    }
    return {
        kind: 'drawn',
        length: arrive + CROWN,
        paints: {
            extraLine: { stroke: '#ffcf4a' },
            extra: { fill: '#f7c531', stroke: '#6b1c0c', width: 1.6 },
            extraLight: { fill: '#fff7df', stroke: '#6b1c0c', width: 1.6 }
        },
        draw(t, pen) {
            let cards = ''
            let trails = ''
            for (let index = 0; index < count; index++) {
                const v = through(t, start + index * GAP, EACH)
                if (v <= 0 || v >= 1) continue
                const eased = v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2
                const fan = (index - (count - 1) / 2) * 24
                const place = (along: number) => ({
                    x: from.x + (to.x - from.x) * along + fan * swell(along),
                    y: from.y + (to.y - from.y) * along - 58 * swell(along)
                })
                const at = place(eased)
                cards += cardShape(
                    at,
                    42 * Math.min(1, v * 5) * (1 - 0.45 * through(v, 0.8, 0.2)),
                    0.25 * Math.sin(v * 9 + index)
                )
                trails += polyline([place(Math.max(0, eased - 0.16)), at])
            }
            pen('extraLine', trails, 0.7, 3)
            pen('extraLight', cards)
            const shown = through(t, start - 0.05 * TEMPO, 0.18 * TEMPO)
            const gone = through(t, arrive + CROWN * 0.45, CROWN * 0.55)
            const at = { x: to.x, y: to.y - 34 - 8 * easeOut(gone) }
            pen('extra', shown > 0 && gone < 1 ? crown(at, 25 * easeOut(shown)) : '', 1 - gone)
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

// Justice: her scales stand over the minion, a hand of cards in each pan, one in each player's
// colour; they tip, the hands cross over, and the scales come level.
export function justice(
    at: Point,
    base: Point,
    outline: Outline,
    colors: [string, string]
): DrawnEffect {
    const length = 1.35 * TEMPO
    return {
        kind: 'drawn',
        length,
        paints: {
            line: { stroke: '#fff2c4' },
            glow: { stroke: '#5f470d', width: 6 },
            core: { stroke: '#f3cf5b', width: 3 },
            bits: { fill: colors[0], stroke: '#1b1620', width: 1.2 },
            bitsLight: { fill: colors[1], stroke: '#1b1620', width: 1.2 }
        },
        draw(t, pen, view) {
            const up = easeOut(through(t, 0, 0.22 * TEMPO))
            const gone = through(t, length - 0.25 * TEMPO, 0.25 * TEMPO)
            const settle = through(t, 0.15 * TEMPO, 0.95 * TEMPO)
            const tip = 0.42 * Math.cos(settle * Math.PI * 3.5) * (1 - settle) ** 0.9
            const pivot = { x: at.x, y: at.y - 84 * up }
            const arm = 62 * up
            const pan = (side: number) => {
                const end = {
                    x: pivot.x + side * arm * Math.cos(tip),
                    y: pivot.y + side * arm * Math.sin(tip)
                }
                return { end, dish: { x: end.x, y: end.y + 40 * up } }
            }
            const left = pan(-1)
            const right = pan(1)
            const dish = ({ end, dish }: ReturnType<typeof pan>) =>
                polyline([{ x: dish.x - 20, y: dish.y }, end, { x: dish.x + 20, y: dish.y }]) +
                `M${round(dish.x - 23)} ${round(dish.y)}Q${round(dish.x)} ${round(dish.y + 19)} ${round(dish.x + 23)} ${round(dish.y)}Z`
            const scales =
                gone < 1
                    ? polyline([{ x: at.x, y: at.y + 2 }, pivot]) +
                      polyline([left.end, right.end]) +
                      dish(left) +
                      dish(right) +
                      dot(pivot.x, pivot.y, 3)
                    : ''
            pen('glow', scales, 0.9 * (1 - gone), 8)
            pen('core', scales, 1 - gone, 4)
            // The hands cross between the pans, one over the other.
            const cross = through(t, 0.38 * TEMPO, 0.42 * TEMPO)
            const v = cross < 0.5 ? 2 * cross * cross : 1 - (-2 * cross + 2) ** 2 / 2
            const hand = (from: Point, to: Point, lift: number) =>
                [-1, 0, 1]
                    .map((leaf) =>
                        cardShape(
                            {
                                x: from.x + (to.x - from.x) * v + leaf * 9,
                                y:
                                    from.y +
                                    (to.y - from.y) * v -
                                    14 -
                                    lift * swell(v) +
                                    Math.abs(leaf) * 1.5
                            },
                            32 * up * (1 - gone),
                            leaf * 0.28
                        )
                    )
                    .join('')
            pen('bits', hand(left.dish, right.dish, 34), 1)
            pen('bitsLight', hand(right.dish, left.dish, -4), 1)
            const level = through(t, 0.95 * TEMPO, 0.35 * TEMPO)
            pen(
                'line',
                level > 0 && level < 1 ? loop(base, outline, view, 4 + 32 * easeOut(level)) : '',
                1 - level,
                2.5
            )
        }
    }
}
