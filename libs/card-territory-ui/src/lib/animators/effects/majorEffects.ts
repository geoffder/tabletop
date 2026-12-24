import type { Point } from '@tabletop/common'
import type { BoardView } from '../../board/view.js'
import { TEMPO } from '../tempo.js'
import {
    dot,
    easeOut,
    loop,
    outlineReach,
    passing,
    round,
    sparkle,
    type Outline
} from './shapes.js'

// The major arcana's own flavours, each in its card's colour, drawn as plain shapes like the
// suits' (no filters: see docs/phone-rendering.md):
// - the Devil compels: a cord snaps taut from its minion to the pyramid it turns, and a comet of
//   crimson circles the pyramid's foot the way it turns, shedding embers (and any minion turning
//   itself, for the Empress, Emperor, Tower or Star, circles in its own way the same, uncorded);
// - the Hierophant consecrates: a beam of pale light comes down on the pyramid it replaces, the
//   new one appearing in it, and spreads in a ring on the table;
// - the Hermit's lantern: what it sends leaves in a glow, a trail of lantern motes floating up
//   where it passes, and lands in a ring of warm light;
// - the World echoes: rings close in on the territory it copies, which flashes violet and glints;
// - Justice and the Hanged Man trade: a light in each colour passes between the minion and the
//   pyramid it targets, crossing on the way, and each lands in a ring;
// - Judgement calls: waves of sound rise from its minion, as the cards come back to the hand.

// A pyramid the Devil turns.
export type Compelled = {
    at: Point
    outline: Outline
    cord?: { from: Point; to: Point }
    clockwise: boolean
}

export type MajorEffect =
    | {
          kind: 'compel'
          at: Point
          outline: Outline
          // The Devil's cord, from its minion to the middle of the pyramid it turns. A minion
          // turning itself has none.
          cord?: { from: Point; to: Point }
          clockwise: boolean
          time: number
          // The others turned with it, for a title whose Devil turns several.
          others?: Compelled[]
      }
    | { kind: 'beam'; at: Point; outline: Outline; height: number }
    | {
          kind: 'lantern'
          from: Point
          to: Point
          fromOutline: Outline
          toOutline: Outline
          time: number
      }
    | { kind: 'echo'; at: Point; outline: Outline }
    | {
          kind: 'swap'
          a: Point
          b: Point
          aOutline: Outline
          aBase: Point
          bOutline: Outline
          bBase: Point
          colors: [string, string]
      }
    | { kind: 'call'; at: Point; outline: Outline; base: Point }

const MAJOR_KINDS = new Set(['compel', 'beam', 'lantern', 'echo', 'swap', 'call'])

export function isMajorEffect(effect: { kind: string } | undefined): effect is MajorEffect {
    return effect !== undefined && MAJOR_KINDS.has(effect.kind)
}

// Each major's colour, and the light at its heart.
export const MAJOR_TINTS = {
    devil: '#b3264a',
    hierophant: '#7f9cff',
    hermit: '#f0a030',
    world: '#8a63e8',
    trade: '#c9d3f0',
    judgement: '#d9542e'
} as const

const LIGHT = {
    devil: '#ff8fb0',
    hierophant: '#f4f7ff',
    hermit: '#ffe39a',
    world: '#e6dcff',
    trade: '#ffffff',
    judgement: '#ffe2b0'
} as const

// How long the beam takes to come down before the pyramid under it is exchanged.
export const BEAM_LEAD = 0.14 * TEMPO
const BEAM = 0.8 * TEMPO
const EMBER = 0.42 * TEMPO
const MOTE = 0.6 * TEMPO
const ARRIVE = 0.5 * TEMPO
const ECHO = 0.8 * TEMPO
const SWAP = 0.6 * TEMPO
const WAVE = 0.6 * TEMPO

type Parts = Record<string, SVGPathElement | null>
type SetPart = (part: SVGPathElement | null, d: string, opacity?: number) => void

// How long the effect plays, from the start of its step.
export function majorLength(effect: MajorEffect): number {
    switch (effect.kind) {
        case 'compel':
            return effect.time + EMBER
        case 'beam':
            return BEAM
        case 'lantern':
            return effect.time + Math.max(ARRIVE, MOTE)
        case 'echo':
            return ECHO
        case 'swap':
            return 0.05 * TEMPO + SWAP + ARRIVE
        case 'call':
            return 0.24 * TEMPO + WAVE
    }
}

// Colours the layers' paths for the effect.
export function paintMajor(effect: MajorEffect, parts: Parts) {
    const paint = (part: SVGPathElement | null, attributes: Record<string, string>) => {
        for (const [name, value] of Object.entries(attributes)) part?.setAttribute(name, value)
    }
    const tint = (key: keyof typeof MAJOR_TINTS) => {
        paint(parts.wash, { fill: MAJOR_TINTS[key] })
        paint(parts.wide, { stroke: MAJOR_TINTS[key] })
        paint(parts.line, { stroke: LIGHT[key] })
        paint(parts.glow, { fill: MAJOR_TINTS[key] })
        paint(parts.core, { fill: LIGHT[key] })
        paint(parts.sparks, { stroke: LIGHT[key] })
        paint(parts.bits, { fill: MAJOR_TINTS[key] })
        paint(parts.bitsLight, { fill: LIGHT[key] })
    }
    switch (effect.kind) {
        case 'compel':
            return tint('devil')
        case 'beam':
            return tint('hierophant')
        case 'lantern':
            return tint('hermit')
        case 'echo':
            return tint('world')
        case 'swap':
            tint('trade')
            paint(parts.bits, { fill: effect.colors[0] })
            paint(parts.bitsLight, { fill: effect.colors[1] })
            return
        case 'call':
            return tint('judgement')
    }
}

export function drawMajor(
    effect: MajorEffect,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    switch (effect.kind) {
        case 'compel':
            return drawCompelled(effect, t, view, parts, set)
        case 'beam':
            return drawBeam(effect, t, view, parts, set)
        case 'lantern':
            return drawLantern(effect, t, view, parts, set)
        case 'echo':
            return drawEcho(effect, t, view, parts, set)
        case 'swap':
            return drawSwap(effect, t, view, parts, set)
        case 'call':
            return drawCall(effect, t, view, parts, set)
    }
}

// The Devil turning one pyramid, or several at once: each drawn alike, on the same layers.
function drawCompelled(
    effect: Extract<MajorEffect, { kind: 'compel' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    const drawn = new Map<SVGPathElement, { d: string; opacity: number }>()
    const gather: SetPart = (part, d, opacity = 1) => {
        if (!part) return
        const was = drawn.get(part)
        drawn.set(part, {
            d: (was?.d ?? '') + d,
            opacity: d === '' ? (was?.opacity ?? 0) : Math.max(was?.opacity ?? 0, opacity)
        })
    }
    for (const turned of [effect, ...(effect.others ?? [])]) {
        drawCompel(
            { kind: 'compel', time: effect.time, ...pickCompelled(turned) },
            t,
            view,
            parts,
            gather
        )
    }
    for (const [part, { d, opacity }] of drawn) set(part, d, opacity)
}

function pickCompelled({ at, outline, cord, clockwise }: Compelled): Compelled {
    return { at, outline, cord, clockwise }
}

// The Devil: the cord, then the comet round the pyramid's foot as it turns.
function drawCompel(
    effect: Extract<MajorEffect, { kind: 'compel' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    // The cord shoots from the minion, wavering, and pulls taut as the pyramid turns.
    let cord = ''
    let cordOpacity = 0
    if (effect.cord) {
        const shoot = Math.min(1, t / (0.16 * TEMPO))
        const slack = Math.max(0, 1 - t / (effect.time * 0.5))
        const { from, to } = effect.cord
        const dx = to.x - from.x
        const dy = to.y - from.y
        const length = Math.hypot(dx, dy) || 1
        const n = { x: -dy / length, y: dx / length }
        const steps = 18
        for (let step = 0; step <= steps; step++) {
            const along = (step / steps) * easeOut(shoot)
            const wave =
                Math.sin(along * Math.PI * 3 + t * 30) * 5 * slack * Math.sin(Math.PI * along)
            const x = from.x + dx * along + n.x * wave
            const y = from.y + dy * along + n.y * wave
            cord += `${step === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`
        }
        cordOpacity = Math.max(0, Math.min(1, (effect.time * 0.95 - t) / (effect.time * 0.35)))
    }
    set(parts.sparks, cord, cordOpacity)
    parts.sparks?.setAttribute('stroke-width', '2.2')

    // The comet, once round the foot as the pyramid turns: the part behind the pyramid drawn
    // under it, the part in front over it.
    const u = t / effect.time
    const rx = outlineReach(effect.outline) * 1.2 + 12
    const ry = rx * view.tilt
    const direction = effect.clockwise ? 1 : -1
    const headAt = (v: number) =>
        Math.PI / 2 + direction * Math.PI * 2 * (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2)
    const fade = u < 0.12 ? u / 0.12 : u > 0.8 ? Math.max(0, (1 - u) / 0.2) : 1
    const behind = { band: '', core: '' }
    const before = { band: '', core: '' }
    if (u > 0 && u < 1) {
        const head = headAt(u)
        const tail = head - direction * 1.8
        const steps = 24
        const points = Array.from({ length: steps + 1 }, (_, step) => {
            const along = step / steps
            const angle = tail + (head - tail) * along
            return { angle, thick: 9 * along ** 1.3 }
        })
        const band = (run: typeof points, share: number) => {
            const at = (angle: number, r: number) =>
                `${round(effect.at.x + r * Math.cos(angle))} ${round(effect.at.y + r * view.tilt * Math.sin(angle))}`
            const outer = run.map(({ angle, thick }) => at(angle, rx + (thick * share) / 2))
            const inner = run.map(({ angle, thick }) => at(angle, rx - (thick * share) / 2))
            return `M${outer.join('L')}L${inner.reverse().join('L')}Z`
        }
        let run = [points[0]!]
        const close = (front: boolean) => {
            if (run.length < 2) return
            const side = front ? before : behind
            side.band += band(run, 1)
            side.core += band(run, 0.38)
        }
        for (let index = 1; index < points.length; index++) {
            const point = points[index]!
            const front = Math.sin(run[0]!.angle) >= 0
            run.push(point)
            if (Math.sin(point.angle) >= 0 !== front || index === points.length - 1) {
                close(front)
                run = [point]
            }
        }
    }
    set(parts.wash, behind.band, 0.9 * fade)
    set(parts.glow, before.band, 0.9 * fade)
    set(parts.core, before.core, fade)
    set(parts.line, '', 0)
    set(parts.wide, '', 0)

    // Embers shed from the comet's head, rising and going out.
    let embers = ''
    let light = ''
    for (let index = 0; index < 9; index++) {
        const born = (index / 9) * effect.time * 0.85
        const v = (t - born) / EMBER
        if (v <= 0 || v >= 1) continue
        const angle = headAt(born / effect.time) + (index % 2 ? 0.2 : -0.2)
        const x = effect.at.x + rx * Math.cos(angle) + ((index % 3) - 1) * 4 * v
        const y = effect.at.y + ry * Math.sin(angle) - (6 + 30 * easeOut(v)) * view.rise
        const r = (index % 3 === 0 ? 2.2 : 1.6) * (1 - v * 0.6)
        if (index % 2 === 0) embers += dot(x, y, r)
        else light += dot(x, y, r)
    }
    set(parts.bits, embers, 1)
    set(parts.bitsLight, light, 1)
}

// The Hierophant: a beam comes down on the pyramid, holds while the new one appears in it, and
// narrows away; a ring spreads on the table where it lands, and motes drift down in it.
function drawBeam(
    effect: Extract<MajorEffect, { kind: 'beam' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    const u = t / BEAM
    const reach = outlineReach(effect.outline)
    const base = effect.at.y
    const top = base - (effect.height + 70) * view.rise
    const down = Math.min(1, t / BEAM_LEAD)
    const bottom = top + (base - top) * easeOut(down)
    const narrow = u < 0.45 ? 1 : Math.max(0, 1 - (u - 0.45) / 0.55)
    const shaft = (width: number) => {
        const half = width * narrow
        if (half <= 0.3) return ''
        const ry = half * view.tilt
        return (
            `M${round(effect.at.x - half * 0.75)} ${round(top)}` +
            `L${round(effect.at.x + half * 0.75)} ${round(top)}` +
            `L${round(effect.at.x + half)} ${round(bottom)}` +
            `A${round(half)} ${round(ry)} 0 0 1 ${round(effect.at.x - half)} ${round(bottom)}Z`
        )
    }
    const fadeTop = Math.min(1, t / (0.06 * TEMPO))
    set(parts.glow, shaft(reach * 1.25), 0.32 * fadeTop * (0.4 + 0.6 * narrow))
    set(parts.core, shaft(reach * 0.55), 0.62 * fadeTop * narrow)
    // Where it lands, a ring on the table and a pale pool.
    const landed = (t - BEAM_LEAD) / (BEAM - BEAM_LEAD)
    const ring =
        landed > 0 && landed < 1
            ? loop(effect.at, effect.outline, view, 4 + 34 * easeOut(landed))
            : ''
    set(parts.wide, ring, 0.35 * (1 - landed))
    set(parts.line, ring, 0.85 * (1 - landed))
    parts.wide?.setAttribute('stroke-width', '7')
    parts.line?.setAttribute('stroke-width', String(1 + 1.8 * Math.max(0, 1 - landed)))
    const pool = landed > 0 && landed < 1 ? loop(effect.at, effect.outline, view, 8) : ''
    set(parts.wash, pool, 0.35 * Math.sin(Math.PI * Math.max(0, landed)))
    // Motes drifting down the beam.
    let motes = ''
    for (let index = 0; index < 7; index++) {
        const start = index * 0.05 * TEMPO
        const v = (t - start) / (BEAM * 0.7)
        if (v <= 0 || v >= 1) continue
        const x = effect.at.x + (((index * 0.37) % 1) - 0.5) * reach * 1.3 * narrow
        const y = top + (base - top) * (0.15 + 0.8 * v)
        motes += sparkle(x, y, (2 + (index % 3)) * Math.sin(Math.PI * v))
    }
    set(parts.bitsLight, motes, 1)
    set(parts.bits, '')
    set(parts.sparks, '')
}

// The Hermit: a glow where what it sends leaves, lantern motes rising where it passes, and a ring
// of warm light where it lands.
function drawLantern(
    effect: Extract<MajorEffect, { kind: 'lantern' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    const leave = t / (effect.time * 0.9)
    const glow = leave < 1 ? loop(effect.from, effect.fromOutline, view, 6 - 6 * leave) : ''
    set(parts.wash, glow, 0.45 * (1 - leave) ** 1.5)
    const land = (t - effect.time * 0.9) / ARRIVE
    const ring =
        land > 0 && land < 1 ? loop(effect.to, effect.toOutline, view, 2 + 30 * easeOut(land)) : ''
    set(parts.wide, ring, 0.4 * (1 - land))
    set(parts.line, ring, 0.9 * (1 - land))
    parts.wide?.setAttribute('stroke-width', '8')
    parts.line?.setAttribute('stroke-width', String(1 + 2 * Math.max(0, 1 - land)))
    // A mote left where the piece passes, as it is eased along its way.
    const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2)
    const dx = effect.to.x - effect.from.x
    const dy = effect.to.y - effect.from.y
    const distance = Math.hypot(dx, dy)
    const count = Math.max(10, Math.min(24, Math.round(distance / 11)))
    let motes = ''
    let light = ''
    let halos = ''
    for (let index = 0; index < count; index++) {
        const along = (index + 0.5) / count
        const born = passing(ease, along) * effect.time
        const v = (t - born) / MOTE
        if (v <= 0 || v >= 1) continue
        const side = ((index * 0.618) % 1) - 0.5
        const x = effect.from.x + dx * along + side * 18 + Math.sin(v * 6 + index) * 3
        const y =
            effect.from.y + dy * along + side * 8 * view.tilt - (4 + 34 * easeOut(v)) * view.rise
        const r = (index % 3 === 0 ? 3.4 : 2.4) * Math.sin(Math.PI * Math.min(1, v * 1.4))
        if (index % 2 === 0) motes += dot(x, y, r)
        else light += dot(x, y, r)
        halos += dot(x, y, r * 2.8)
    }
    set(parts.bits, motes, 1)
    set(parts.bitsLight, light, 1)
    set(parts.glow, halos, 0.3)
}

// The World: rings close in on the territory copied, which flashes and glints.
function drawEcho(
    effect: Extract<MajorEffect, { kind: 'echo' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    let rings = ''
    let fade = 0
    for (const delay of [0, 0.1, 0.2]) {
        const u = (t - delay * TEMPO) / (0.4 * TEMPO)
        if (u <= 0 || u >= 1) continue
        rings += loop(effect.at, effect.outline, view, 3 + 40 * (1 - easeOut(u)))
        fade = Math.max(fade, Math.sin(Math.PI * u))
    }
    set(parts.wide, rings, 0.35 * fade)
    set(parts.line, rings, 0.9 * fade)
    parts.wide?.setAttribute('stroke-width', '6')
    parts.line?.setAttribute('stroke-width', '1.8')
    const flash = (t - 0.4 * TEMPO) / (0.4 * TEMPO)
    const card = flash > 0 && flash < 1 ? loop(effect.at, effect.outline, view, 3) : ''
    set(parts.wash, card, 0.45 * Math.sin(Math.PI * Math.max(0, flash)))
    // Glints round the card's edge.
    const reach = outlineReach(effect.outline) * 1.3
    let glints = ''
    let light = ''
    for (let index = 0; index < 8; index++) {
        const v = (t - (0.32 + (index % 4) * 0.06) * TEMPO) / (0.36 * TEMPO)
        if (v <= 0 || v >= 1) continue
        const turn = ((index * 0.618 + 0.1) % 1) * Math.PI * 2
        const x = effect.at.x + reach * Math.cos(turn)
        const y = effect.at.y + reach * Math.sin(turn) * view.tilt - 10 * v * view.rise
        const size = (3 + 2.5 * (index % 3)) * Math.sin(Math.PI * v)
        if (index % 2 === 0) glints += sparkle(x, y, size)
        else light += sparkle(x, y, size)
    }
    set(parts.bits, glints, 1)
    set(parts.bitsLight, light, 1)
}

// Justice and the Hanged Man: a light in each colour passes between minion and target on arcs
// either side, and each lands in a ring.
function drawSwap(
    effect: Extract<MajorEffect, { kind: 'swap' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    const start = 0.05 * TEMPO
    const raw = Math.max(0, Math.min(1, (t - start) / SWAP))
    const p = raw < 0.5 ? 2 * raw * raw : 1 - (-2 * raw + 2) ** 2 / 2
    const { a, b } = effect
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy) || 1
    const bow = Math.min(60, length * 0.32)
    const n = { x: (-dy / length) * bow, y: (dx / length) * bow }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const along = (from: Point, to: Point, side: number, v: number) => {
        const c = { x: mid.x + n.x * side, y: mid.y + n.y * side }
        const w = 1 - v
        return {
            x: w * w * from.x + 2 * w * v * c.x + v * v * to.x,
            y: w * w * from.y + 2 * w * v * c.y + v * v * to.y
        }
    }
    let one = ''
    let other = ''
    let cores = ''
    let halos = ''
    if (t > start && raw < 1) {
        for (let trail = 0; trail < 6; trail++) {
            const v = p - trail * 0.035
            if (v <= 0) continue
            const r = 6.2 * (1 - trail * 0.14)
            const x = along(a, b, 1, v)
            const y = along(b, a, -1, v)
            one += dot(x.x, x.y, r)
            other += dot(y.x, y.y, r)
            if (trail === 0) {
                cores += dot(x.x, x.y, 2.6) + dot(y.x, y.y, 2.6)
                halos += dot(x.x, x.y, 14) + dot(y.x, y.y, 14)
            }
        }
    }
    set(parts.bits, one, 1)
    set(parts.bitsLight, other, 1)
    set(parts.core, cores, 1)
    set(parts.glow, halos, 0.35)
    const land = (t - start - SWAP) / ARRIVE
    const rings =
        land > 0 && land < 1
            ? loop(effect.aBase, effect.aOutline, view, 2 + 26 * easeOut(land)) +
              loop(effect.bBase, effect.bOutline, view, 2 + 26 * easeOut(land))
            : ''
    set(parts.wide, rings, 0.35 * (1 - land))
    set(parts.line, rings, 0.9 * (1 - land))
    parts.wide?.setAttribute('stroke-width', '7')
    parts.line?.setAttribute('stroke-width', String(1 + 1.6 * Math.max(0, 1 - land)))
}

// Judgement: three waves rise from the minion's tip, widening as they go, over a ring on the
// table.
function drawCall(
    effect: Extract<MajorEffect, { kind: 'call' }>,
    t: number,
    view: BoardView,
    parts: Parts,
    set: SetPart
) {
    let cores = ''
    let glows = ''
    for (const delay of [0, 0.12, 0.24]) {
        const u = (t - delay * TEMPO) / WAVE
        if (u <= 0 || u >= 1) continue
        const r = 12 + 58 * easeOut(u)
        const centre = { x: effect.at.x, y: effect.at.y - 10 * u }
        const width = 7.5 * (1 - u * 0.7)
        cores += wave(centre, r, width * 0.45)
        glows += wave(centre, r, width)
    }
    set(parts.core, cores, 1)
    set(parts.glow, glows, 0.85)
    const u = t / WAVE
    const ring = u > 0 && u < 1 ? loop(effect.base, effect.outline, view, 4 + 26 * easeOut(u)) : ''
    set(parts.wide, ring, 0.3 * (1 - u))
    set(parts.line, ring, 0.8 * (1 - u))
    parts.wide?.setAttribute('stroke-width', '6')
    parts.line?.setAttribute('stroke-width', String(1 + 1.4 * Math.max(0, 1 - u)))
}

// An arc over `centre` of radius `r`, thickest at its top and pointed at its ends.
function wave(centre: Point, r: number, width: number): string {
    if (width <= 0.2) return ''
    const from = (-155 * Math.PI) / 180
    const to = (-25 * Math.PI) / 180
    const steps = 14
    const outer: string[] = []
    const inner: string[] = []
    for (let step = 0; step <= steps; step++) {
        const along = step / steps
        const angle = from + (to - from) * along
        const thick = width * Math.sin(Math.PI * along)
        const point = (radius: number) =>
            `${round(centre.x + radius * Math.cos(angle))} ${round(centre.y + radius * Math.sin(angle) * 0.7)}`
        outer.push(point(r + thick / 2))
        inner.push(point(r - thick / 2))
    }
    return `M${outer.join('L')}L${inner.reverse().join('L')}Z`
}
