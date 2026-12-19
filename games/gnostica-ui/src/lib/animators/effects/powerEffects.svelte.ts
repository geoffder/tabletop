import type { Attachment } from 'svelte/attachments'
import type { Point } from '@tabletop/common'
import { gsap } from 'gsap'
import { PowerKind, type PyramidSize } from '@tabletop/gnostica'
import { POWER_TINTS } from '$lib/board/icons.js'
import {
    drawPyramid,
    plasticColor,
    type PyramidColor,
    type PyramidPose
} from '$lib/board/pyramid.js'
import type { BoardView } from '$lib/board/view.js'
import { TEMPO } from '../tempo.js'

// Each suit's power has its own flavour on the board, in its suit's colour, drawn as plain
// shapes over the pieces it touches (no filters: see docs/phone-rendering.md):
// - a sword's blade flies from each minion to what it attacks and strikes it in a burst of
//   sparks: a pyramid shrunk throws off chips, one destroyed shatters into shards of its plastic;
// - a rod's piece or card leaves a trail of leaves as it moves, as the suit's staves sprout;
// - a cup's new piece lands in a splash, with ripples spreading over the table round it;
// - a disc's grown piece glows gold, a ring spreading from it and glints rising round it.
// Every minion that acts first flashes a ring in its suit's colour.

// A blade's flight from its minion, which the move waits for before the blow lands.
export const STRIKE = 0.17 * TEMPO
const BURST = 0.28 * TEMPO
const SLASH = 0.16 * TEMPO
// The shards hold together a moment, cracked, before they burst apart.
const CRACK = 0.05 * TEMPO
const SPARKS = 0.34 * TEMPO
const SHARDS = 0.62 * TEMPO
const CHARGE = 0.32 * TEMPO
const LEAF = 0.6 * TEMPO
const RIPPLE = 0.55 * TEMPO
const DROPS = 0.42 * TEMPO
const GLOW = 0.6 * TEMPO
const GLINT = 0.7 * TEMPO

const WHITE = '#fffaf0'
const SWORD = POWER_TINTS[PowerKind.Sword] ?? '#cc3a2c'
const ROD = POWER_TINTS[PowerKind.Rod] ?? '#2e9a4a'
const CUP = POWER_TINTS[PowerKind.Cup] ?? '#2f6fd0'
const DISC = POWER_TINTS[PowerKind.Disc] ?? '#d6a514'
const FLARE = '#ffb347'
const LEAVES = ['#2e9a4a', '#4cb85c', '#7cc96a', '#1f7a3a']
const WATER = '#8cc4ff'
const GOLD = '#ffe27a'

// What shows on the table round a piece or card: an ellipse round a pyramid's base, or a
// card's outline, as the table is tilted.
export type Outline = { kind: 'round'; reach: number } | Card
type Card = { kind: 'card'; width: number; height: number; turn: number }

// A pyramid as the board draws it, for the shards it breaks into.
export type Drawn = {
    at: Point
    color: PyramidColor
    size: PyramidSize
    pose: PyramidPose
    scale: number
}

export type PowerEffect =
    | {
          kind: 'strike'
          // Where each blade flies from, and the middle of what it strikes.
          from: Point[]
          to: Point
          // A pyramid struck: shattered when destroyed, chipped when shrunk.
          piece?: Drawn & { shatter: boolean }
          outline: Outline
          base: Point
      }
    | {
          kind: 'trail'
          from: Point
          to: Point
          // Where the Chariot's first rod leaves it, the second going on from there.
          via?: Point
          // How wide a path the leaves fall along, and how long the piece takes on each leg.
          width: number
          time: number
          lift: number
      }
    | { kind: 'splash'; at: Point; outline: Outline; height: number; when: number }
    | { kind: 'glint'; at: Point; outline: Outline; height: number; when: number }

// A minion flashing its suit's ring as it acts.
export type Charge = { at: Point; outline: Outline; color: string }

// A shard of a shattered pyramid, or a chip off a struck one: its points round its own middle,
// and where that middle starts.
export type Shard = { key: number; points: string; fill: string; x: number; y: number }

type Flight = {
    shard: Shard
    // Across and into the table, and up from it, in board units a second, as it is thrown.
    vx: number
    vy: number
    vz: number
    // How high it starts, and how fast it spins.
    z: number
    spin: number
    life: number
}

export class PowerEffects {
    // Whether the layers are drawn, and the shards and chips of the step about to play.
    drawn = $state(false)
    shards: Shard[] = $state([])
    private under: SVGGElement | undefined
    private over: SVGGElement | undefined
    private readonly shardNodes = new Map<number, SVGPolygonElement>()

    readonly underAt: Attachment<SVGGElement> = (node) => {
        this.under = node
        return () => {
            if (this.under === node) this.under = undefined
        }
    }

    readonly overAt: Attachment<SVGGElement> = (node) => {
        this.over = node
        return () => {
            if (this.over === node) this.over = undefined
        }
    }

    shard(key: number): Attachment<SVGPolygonElement> {
        return (node) => {
            this.shardNodes.set(key, node)
            return () => {
                if (this.shardNodes.get(key) === node) this.shardNodes.delete(key)
            }
        }
    }

    // Draws the layers for an effect about to play, and the shards it throws, before the board
    // draws its next frame.
    show(effect: PowerEffect | undefined, view: BoardView) {
        this.drawn = true
        const piece = effect?.kind === 'strike' ? effect.piece : undefined
        this.shards = !piece ? [] : piece.shatter ? shardsOf(piece, view) : chipsOf(piece, view)
    }

    clear() {
        this.drawn = false
        this.shards = []
        for (const node of [this.under, this.over]) {
            for (const part of node?.querySelectorAll('path') ?? []) part.setAttribute('d', '')
        }
    }

    // Puts the effect on `timeline` from 0, with the ring each acting minion flashes.
    play(
        timeline: gsap.core.Timeline,
        effect: PowerEffect | undefined,
        charges: Charge[],
        view: BoardView
    ) {
        const under = this.under
        const over = this.over
        if (!under || !over) return
        const parts = {
            wash: under.querySelector<SVGPathElement>('.fx-wash'),
            wide: under.querySelector<SVGPathElement>('.fx-wide'),
            line: under.querySelector<SVGPathElement>('.fx-line'),
            charge: under.querySelector<SVGPathElement>('.fx-charge'),
            glow: over.querySelector<SVGPathElement>('.fx-glow'),
            core: over.querySelector<SVGPathElement>('.fx-core'),
            sparks: over.querySelector<SVGPathElement>('.fx-sparks'),
            bits: over.querySelector<SVGPathElement>('.fx-bits'),
            bitsLight: over.querySelector<SVGPathElement>('.fx-bits-light')
        }
        const paint = (part: SVGPathElement | null, attributes: Record<string, string>) => {
            for (const [name, value] of Object.entries(attributes)) part?.setAttribute(name, value)
        }
        // Only the leaves are outlined.
        for (const part of [parts.wash, parts.glow, parts.core, parts.bits, parts.bitsLight]) {
            part?.setAttribute('stroke', 'none')
        }
        const set = (part: SVGPathElement | null, d: string, opacity = 1) => {
            part?.setAttribute('d', d)
            part?.setAttribute('opacity', String(Math.max(0, Math.min(1, opacity))))
        }

        const chargeColor = charges[0]?.color ?? WHITE
        paint(parts.charge, { stroke: chargeColor })
        const drawCharges = (t: number) => {
            const u = t / CHARGE
            if (u <= 0 || u >= 1 || charges.length === 0) return set(parts.charge, '')
            const d = charges
                .map(({ at, outline }) => loop(at, outline, view, 4 + 22 * easeOut(u)))
                .join('')
            set(parts.charge, d, (1 - u) ** 1.5)
            parts.charge?.setAttribute('stroke-width', String(5 * (1 - u) + 1))
        }

        let draw: (t: number) => void = () => undefined
        let length = CHARGE
        if (effect?.kind === 'strike') {
            paint(parts.glow, { fill: SWORD })
            paint(parts.core, { fill: WHITE })
            paint(parts.sparks, { stroke: FLARE })
            paint(parts.wide, { stroke: SWORD })
            paint(parts.line, { stroke: WHITE })
            const flights = this.flightsOf(effect)
            length = STRIKE + Math.max(BURST, SPARKS, flights.length > 0 ? SHARDS : 0)
            draw = (t) => {
                this.drawStrike(effect, flights, t, view, parts, set)
            }
            if (effect.piece?.shatter) {
                // The pyramid breaks as the blade lands: its shards take its place.
                for (const shard of this.shards) {
                    const node = this.shardNodes.get(shard.key)
                    node?.setAttribute('opacity', '0')
                }
            }
        } else if (effect?.kind === 'trail') {
            paint(parts.wash, { fill: '#7cc96a' })
            const legs = legsOf(effect).map((leg) => ({ ...leg, leaves: leavesOf(leg) }))
            length = effect.time * legs.length + LEAF
            draw = (t) => drawTrail(legs, t, view, parts, set)
        } else if (effect?.kind === 'splash') {
            paint(parts.wide, { stroke: CUP })
            paint(parts.line, { stroke: WATER })
            paint(parts.bits, { fill: CUP })
            paint(parts.bitsLight, { fill: WATER })
            length = effect.when + Math.max(RIPPLE + 0.16, DROPS)
            draw = (t) => drawSplash(effect, t - effect.when, view, parts, set)
        } else if (effect?.kind === 'glint') {
            paint(parts.wide, { stroke: DISC })
            paint(parts.line, { stroke: GOLD })
            paint(parts.wash, { fill: GOLD })
            paint(parts.bits, { fill: DISC })
            paint(parts.bitsLight, { fill: GOLD })
            length = effect.when + Math.max(GLOW, GLINT)
            draw = (t) => drawGlint(effect, t - effect.when, view, parts, set)
        }

        const clock = { t: 0 }
        const frame = () => {
            drawCharges(clock.t)
            draw(clock.t)
        }
        timeline.to(
            clock,
            {
                t: length,
                duration: length,
                ease: 'none',
                onStart: frame,
                onUpdate: frame,
                onComplete: () => this.clear()
            },
            0
        )
    }

    private flightsOf(effect: Extract<PowerEffect, { kind: 'strike' }>): Flight[] {
        const piece = effect.piece
        if (!piece) return []
        const random = seeded(this.shards.length * 7919 + Math.round(piece.at.x * 13))
        return this.shards.map((shard) => {
            // Away from the middle of the pyramid, and up.
            const dx = shard.x - effect.base.x
            const away = Math.sign(dx || random() - 0.5)
            const strength = piece.shatter ? 1 : 0.8
            return {
                shard,
                vx: strength * (away * (50 + 130 * random()) + dx * 2.2),
                vy: strength * (random() - 0.5) * 120,
                vz: strength * (110 + 170 * random()),
                z: Math.max(0, effect.base.y - shard.y),
                spin: (random() - 0.5) * 1100,
                life: SHARDS * (0.75 + 0.25 * random())
            }
        })
    }

    private drawStrike(
        effect: Extract<PowerEffect, { kind: 'strike' }>,
        flights: Flight[],
        t: number,
        view: BoardView,
        parts: Record<string, SVGPathElement | null>,
        set: (part: SVGPathElement | null, d: string, opacity?: number) => void
    ) {
        // Each blade flies from its minion, a streak tapering back from its edge, and sinks into
        // what it strikes.
        const flying = t / STRIKE
        let blades = ''
        let glows = ''
        for (const from of effect.from) {
            if (flying >= 1.35) break
            const head = Math.min(1, easeIn(Math.min(1, flying)))
            const tail = Math.max(
                0,
                Math.min(1, flying > 1 ? 0.55 + (flying - 1) * 1.3 : head - 0.55)
            )
            if (tail >= head) continue
            blades += streak(from, effect.to, tail, head, 5)
            glows += streak(from, effect.to, Math.max(0, tail - 0.1), head, 12)
        }
        const after = t - STRIKE
        // The burst where it lands: a star of light, ringed on the table.
        const burst = after / BURST
        let star = ''
        let flare = ''
        if (burst > 0 && burst < 1) {
            const reach = 16 + 26 * easeOut(burst)
            star = starPath(effect.to, reach, reach * 0.22, 8, burst * 0.6)
            flare = starPath(effect.to, reach * 1.35, reach * 0.4, 8, burst * 0.6)
        }
        // The cut: a crescent swept across what it strikes, as the blade lands.
        const cut = (t - STRIKE * 0.7) / SLASH
        const reach = effect.piece ? 26 : 46
        const slash = crescent(effect.to, reach, cut, 10)
        const slashGlow = crescent(effect.to, reach, cut, 22)
        set(parts.core, blades + star + slash, burst > 0 ? 1 - burst ** 2 : 1)
        set(parts.glow, glows + flare + slashGlow, 0.55 * (burst > 0 ? 1 - burst : 1))
        const ring =
            burst > 0 && burst < 1
                ? loop(effect.base, effect.outline, view, 6 + 30 * easeOut(burst))
                : ''
        set(parts.wide, ring, 0.35 * (1 - burst))
        set(parts.line, ring, 0.8 * (1 - burst))
        parts.wide?.setAttribute('stroke-width', '7')
        parts.line?.setAttribute('stroke-width', String(2.2 * (1 - burst) + 0.6))
        // Sparks thrown out from the blow.
        const spark = after / SPARKS
        let lines = ''
        if (spark > 0 && spark < 1) {
            const out = easeOut(spark)
            for (let index = 0; index < 12; index++) {
                const turn = ((index + 0.37 * (index % 3)) / 12) * Math.PI * 2
                const far = 10 + (34 + 10 * (index % 4)) * out
                const near = far - 12 * (1 - spark)
                const at = (distance: number) => ({
                    x: effect.to.x + distance * Math.cos(turn),
                    y: effect.to.y + distance * Math.sin(turn) * 0.8 + 18 * spark * spark
                })
                const a = at(near)
                const b = at(far)
                lines += `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`
            }
        }
        set(parts.sparks, lines, 1 - spark)
        parts.sparks?.setAttribute('stroke-width', String(2.4 * (1 - spark) + 0.6))
        // Shards and chips thrown off as it lands, falling to the table and sliding to rest.
        for (const flight of flights) {
            const node = this.shardNodes.get(flight.shard.key)
            if (!node) continue
            if (after <= 0) {
                node.setAttribute('opacity', '0')
                continue
            }
            // Cracked in place a moment, then thrown.
            if (after < CRACK) {
                const shake = (flight.shard.key % 2 ? 1 : -1) * 0.8
                node.setAttribute(
                    'transform',
                    `translate(${round(flight.shard.x + shake)} ${round(flight.shard.y)})`
                )
                node.setAttribute('opacity', '1')
                continue
            }
            const s = after - CRACK
            const g = 1100
            const lands = (flight.vz + Math.sqrt(flight.vz ** 2 + 2 * g * flight.z)) / g
            const z = s < lands ? flight.z + flight.vz * s - 0.5 * g * s * s : 0
            // Across the table it slows, quickly once it lands.
            const slow = 2.4
            const glide = (time: number) => (1 - Math.exp(-slow * time)) / slow
            const travel = s < lands ? glide(s) : glide(lands) + glide(s - lands) * 0.35
            const x = flight.shard.x + flight.vx * travel
            const y = effect.base.y + flight.vy * travel * view.tilt - z * view.rise
            const spun = flight.spin * (s < lands ? s : lands + (s - lands) * 0.2)
            const fade = Math.max(0, Math.min(1, (flight.life - s) / (flight.life * 0.35)))
            node.setAttribute(
                'transform',
                `translate(${round(x)} ${round(y)}) rotate(${round(spun)}) scale(${round(0.95 - 0.25 * (s / flight.life))})`
            )
            node.setAttribute('opacity', String(round(fade)))
        }
    }
}

// Rod: leaves shed along the way a piece or card moves, behind it as it goes, falling to the
// table and drifting as they fade; a faint green wash behind it on the table.
type Leaf = {
    along: number
    side: number
    drift: number
    turn: number
    spin: number
    size: number
    color: number
}

type Trail = Extract<PowerEffect, { kind: 'trail' }>
// A stretch of a trail, from one place to the next, starting `start` into it.
type TrailLeg = { from: Point; to: Point; width: number; time: number; lift: number; start: number }

function legsOf(effect: Trail): TrailLeg[] {
    const leg = { width: effect.width, time: effect.time, lift: effect.lift }
    return effect.via
        ? [
              { ...leg, from: effect.from, to: effect.via, start: 0 },
              { ...leg, from: effect.via, to: effect.to, start: effect.time }
          ]
        : [{ ...leg, from: effect.from, to: effect.to, start: 0 }]
}

function leavesOf(effect: TrailLeg): Leaf[] {
    const distance = Math.hypot(effect.to.x - effect.from.x, effect.to.y - effect.from.y)
    const count = Math.max(8, Math.min(22, Math.round(distance / 11)))
    const random = seeded(Math.round(distance * 31) + count)
    return Array.from({ length: count }, (_, index) => ({
        along: (index + 0.3 + 0.4 * random()) / count,
        side: (random() - 0.5) * effect.width,
        drift: (random() - 0.5) * 26,
        turn: random() * 360,
        spin: (random() - 0.5) * 420,
        size: 10 + 6 * random(),
        color: Math.floor(random() * LEAVES.length)
    }))
}

function drawTrail(
    legs: (TrailLeg & { leaves: Leaf[] })[],
    t: number,
    view: BoardView,
    parts: Record<string, SVGPathElement | null>,
    set: (part: SVGPathElement | null, d: string, opacity?: number) => void
) {
    let wash = ''
    let washOpacity = 0
    const groups: string[] = Array.from({ length: LEAVES.length }, () => '')
    for (const leg of legs) {
        const drawn = trailLeg(leg, leg.leaves, t - leg.start, view)
        if (!drawn) continue
        wash += drawn.wash
        washOpacity = Math.max(washOpacity, drawn.washOpacity)
        drawn.groups.forEach((group, index) => (groups[index] += group))
    }
    set(parts.wash, wash, washOpacity)
    set(parts.bits, '', 0)
    // Leaves are drawn in their greens through the four paths the layers have: the wash's
    // colour stays on the table, the rest go over the pieces.
    paintLeaves(parts, groups)
}

// One leg of a trail, `t` into it: the wash behind the piece and the leaves it has shed.
function trailLeg(
    leg: TrailLeg,
    leaves: Leaf[],
    t: number,
    view: BoardView
): { wash: string; washOpacity: number; groups: string[] } | undefined {
    if (t <= 0) return undefined
    const ease = gsap.parseEase('power2.inOut')
    const going = Math.min(1, t / leg.time)
    const head = ease(going)
    const point = (along: number) => ({
        x: leg.from.x + (leg.to.x - leg.from.x) * along,
        y: leg.from.y + (leg.to.y - leg.from.y) * along
    })
    // A wash on the table behind the piece, narrowing back along its way.
    const tail = Math.max(0, head - 0.45)
    const settled = t > leg.time ? (t - leg.time) / (LEAF * 0.6) : 0
    const wash =
        settled < 1 && head > tail
            ? streak(point(0), point(1), tail + (head - tail) * settled, head, leg.width * 0.6)
            : ''
    // Each leaf falls from the piece as it passes, and drifts down to the table as it fades.
    const groups: string[] = Array.from({ length: LEAVES.length }, () => '')
    for (const leaf of leaves) {
        const shed = passing(ease, leaf.along) * leg.time
        const age = t - shed
        if (age <= 0 || age >= LEAF) continue
        const u = age / LEAF
        const at = point(leaf.along)
        const fall = leg.lift * (1 - easeOut(Math.min(1, u * 1.4)))
        const x = at.x + leaf.side + leaf.drift * easeOut(u)
        const y = at.y + leaf.side * 0.2 * view.tilt - fall * view.rise + 4 * u
        const grow = Math.min(1, u * 5) * (1 - Math.max(0, (u - 0.7) / 0.3))
        groups[leaf.color] += leafPath(x, y, leaf.size * grow, leaf.turn + leaf.spin * u)
    }
    return { wash, washOpacity: 0.4 * Math.max(0, 1 - settled), groups }
}

function paintLeaves(parts: Record<string, SVGPathElement | null>, groups: string[]) {
    const holders = [parts.bits, parts.bitsLight, parts.core, parts.glow]
    holders.forEach((part, index) => {
        part?.setAttribute('fill', LEAVES[index] ?? ROD)
        part?.setAttribute('stroke', '#0d3d1c')
        part?.setAttribute('stroke-width', '0.8')
        part?.setAttribute('d', groups[index] ?? '')
        part?.setAttribute('opacity', '1')
    })
}

// Cup: as the piece lands, water splashes up round it in drops and ripples spread over the
// table.
function drawSplash(
    effect: Extract<PowerEffect, { kind: 'splash' }>,
    after: number,
    view: BoardView,
    parts: Record<string, SVGPathElement | null>,
    set: (part: SVGPathElement | null, d: string, opacity?: number) => void
) {
    if (after <= 0) {
        for (const part of [parts.wide, parts.line, parts.bits, parts.bitsLight]) set(part, '')
        return
    }
    let rings = ''
    let fade = 0
    for (const delay of [0, 0.08, 0.16]) {
        const u = (after - delay) / RIPPLE
        if (u <= 0 || u >= 1) continue
        rings += loop(effect.at, effect.outline, view, 4 + 46 * easeOut(u))
        fade = Math.max(fade, 1 - u)
    }
    set(parts.wide, rings, 0.3 * fade)
    set(parts.line, rings, 0.85 * fade)
    parts.wide?.setAttribute('stroke-width', '6')
    parts.line?.setAttribute('stroke-width', String(1 + 1.6 * fade))
    // Drops thrown up and out, falling back.
    const u = after / DROPS
    let drops = ''
    let light = ''
    if (u < 1) {
        const reach = outlineReach(effect.outline)
        for (let index = 0; index < 12; index++) {
            const turn = ((index + 0.5 * (index % 2)) / 12) * Math.PI * 2
            const out = reach * 0.7 + (18 + 8 * (index % 3)) * u
            const up = (60 + 26 * (index % 4)) * u - 150 * u * u
            const x = effect.at.x + out * Math.cos(turn)
            const y = effect.at.y + out * Math.sin(turn) * view.tilt - Math.max(0, up) * view.rise
            const r = (2.6 - 1.2 * u) * (index % 3 === 0 ? 1.3 : 1)
            if (index % 2 === 0) drops += dot(x, y, r)
            else light += dot(x, y, r)
        }
    }
    set(parts.bits, drops, 1 - u ** 3)
    set(parts.bitsLight, light, 1 - u ** 3)
}

// Disc: the piece glows gold as it grows, a ring spreading on the table round it and glints
// rising round it and twinkling out.
function drawGlint(
    effect: Extract<PowerEffect, { kind: 'glint' }>,
    after: number,
    view: BoardView,
    parts: Record<string, SVGPathElement | null>,
    set: (part: SVGPathElement | null, d: string, opacity?: number) => void
) {
    if (after <= 0) {
        for (const part of [parts.wash, parts.wide, parts.line, parts.bits, parts.bitsLight]) {
            set(part, '')
        }
        return
    }
    const u = after / GLOW
    const ring = u < 1 ? loop(effect.at, effect.outline, view, 2 + 34 * easeOut(u)) : ''
    set(parts.wide, ring, 0.4 * (1 - u))
    set(parts.line, ring, 0.9 * (1 - u))
    parts.wide?.setAttribute('stroke-width', '8')
    parts.line?.setAttribute('stroke-width', String(1 + 2 * (1 - Math.min(1, u))))
    // A warm wash on the table under it, swelling and fading.
    const wash = u < 1 ? loop(effect.at, effect.outline, view, 6 * easeOut(u)) : ''
    set(parts.wash, wash, 0.3 * Math.sin(Math.PI * Math.min(1, u)))
    const reach = outlineReach(effect.outline)
    let glints = ''
    let light = ''
    for (let index = 0; index < 10; index++) {
        const start = (index % 5) * 0.06
        const v = (after - start) / (GLINT - start)
        if (v <= 0 || v >= 1) continue
        const turn = ((index * 0.61803) % 1) * Math.PI * 2
        const out = reach * (0.75 + 0.3 * (index % 3))
        const x = effect.at.x + out * Math.cos(turn)
        const y =
            effect.at.y +
            out * Math.sin(turn) * view.tilt -
            (effect.height * (0.15 + 0.9 * easeOut(v)) + 8 * (index % 2)) * view.rise
        const size = (3 + 3 * (index % 3)) * Math.sin(Math.PI * v)
        if (index % 2 === 0) glints += sparkle(x, y, size)
        else light += sparkle(x, y, size)
    }
    set(parts.bits, glints, 1)
    set(parts.bitsLight, light, 1)
}

// A pyramid's faces, broken into shards: each face split at its middle and the middles of its
// sides into four, and the lit faces' shards in their own shade.
function shardsOf(piece: Drawn, view: BoardView): Shard[] {
    const drawing = drawPyramid(view, piece.color, piece.size, piece.pose)
    const shards: Shard[] = []
    let key = 0
    for (const face of drawing.faces) {
        const corners = face.points.split(' ').map((pair) => {
            const [x, y] = pair.split(',').map(Number)
            return { x: (x ?? 0) * piece.scale, y: (y ?? 0) * piece.scale }
        })
        const [a, b, c] = corners
        if (!a || !b || !c) continue
        const ab = midpoint(a, b)
        const bc = midpoint(b, c)
        const ca = midpoint(c, a)
        const pieces = [
            [a, ab, ca],
            [ab, b, bc],
            [ca, bc, c],
            [ab, bc, ca]
        ]
        for (const triangle of pieces) {
            const middle = {
                x: (triangle[0]!.x + triangle[1]!.x + triangle[2]!.x) / 3,
                y: (triangle[0]!.y + triangle[1]!.y + triangle[2]!.y) / 3
            }
            shards.push({
                key: key++,
                points: triangle
                    .map((point) => `${round(point.x - middle.x)},${round(point.y - middle.y)}`)
                    .join(' '),
                fill: face.facing ? face.fill : plasticColor(piece.color, 'deep'),
                x: piece.at.x + middle.x,
                y: piece.at.y + middle.y
            })
        }
    }
    return shards
}

// Chips off a pyramid struck but not destroyed: a few of its shards, small, from the faces
// turned to the viewer.
function chipsOf(piece: Drawn, view: BoardView): Shard[] {
    const lit = shardsOf(piece, view).filter((_, index) => index % 3 === 1)
    return lit.slice(-6).map((shard, key) => ({
        ...shard,
        key,
        points: shard.points
            .split(' ')
            .map((pair) =>
                pair
                    .split(',')
                    .map((value) => round(Number(value) * 0.7))
                    .join(',')
            )
            .join(' ')
    }))
}

// A streak along the line from `from` to `to`, between fractions `tail` and `head` of it,
// widest at its head and tapering to a point at its tail.
function streak(from: Point, to: Point, tail: number, head: number, width: number): string {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy) || 1
    const nx = -dy / length
    const ny = dx / length
    const at = (along: number) => ({ x: from.x + dx * along, y: from.y + dy * along })
    const t = at(tail)
    const h = at(head)
    const tip = at(Math.min(1, head + 6 / length))
    const half = width / 2
    return (
        `M${round(t.x)} ${round(t.y)}` +
        `L${round(h.x + nx * half)} ${round(h.y + ny * half)}` +
        `L${round(tip.x)} ${round(tip.y)}` +
        `L${round(h.x - nx * half)} ${round(h.y - ny * half)}Z`
    )
}

// A crescent swept across `at` from upper left to lower right, `sweep` of the way through its
// stroke: its leading edge runs ahead and its tail thins away behind it.
function crescent(at: Point, reach: number, sweep: number, width: number): string {
    if (sweep <= 0 || sweep >= 1.7) return ''
    const from = (-150 * Math.PI) / 180
    const to = (20 * Math.PI) / 180
    const head = Math.min(1, sweep)
    const tail = Math.max(0, sweep - 0.7)
    if (head <= tail) return ''
    const steps = 14
    const outer: string[] = []
    const inner: string[] = []
    for (let step = 0; step <= steps; step++) {
        const along = tail + ((head - tail) * step) / steps
        const angle = from + (to - from) * along
        const thick =
            width *
            Math.sin(Math.PI * Math.min(1, Math.max(0, (along - tail) / (head - tail || 1))))
        const point = (r: number) =>
            `${round(at.x + r * Math.cos(angle))} ${round(at.y + r * Math.sin(angle) * 0.62)}`
        outer.push(point(reach + thick / 2))
        inner.push(point(reach - thick / 2))
    }
    return `M${outer.join('L')}L${inner.reverse().join('L')}Z`
}

function starPath(at: Point, outer: number, inner: number, points: number, turn: number): string {
    let d = ''
    for (let index = 0; index < points * 2; index++) {
        const angle = turn + (index / (points * 2)) * Math.PI * 2
        const r = index % 2 === 0 ? outer * (index % 4 === 0 ? 1 : 0.62) : inner
        const x = at.x + r * Math.cos(angle)
        const y = at.y + r * Math.sin(angle)
        d += `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`
    }
    return d + 'Z'
}

// A four-pointed glint.
function sparkle(x: number, y: number, size: number): string {
    if (size <= 0.2) return ''
    const thin = size * 0.22
    return (
        `M${round(x)} ${round(y - size)}L${round(x + thin)} ${round(y - thin)}` +
        `L${round(x + size)} ${round(y)}L${round(x + thin)} ${round(y + thin)}` +
        `L${round(x)} ${round(y + size)}L${round(x - thin)} ${round(y + thin)}` +
        `L${round(x - size)} ${round(y)}L${round(x - thin)} ${round(y - thin)}Z`
    )
}

function leafPath(x: number, y: number, size: number, turn: number): string {
    if (size <= 0.3) return ''
    const angle = (turn * Math.PI) / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const at = (u: number, v: number) =>
        `${round(x + u * cos - v * sin)} ${round(y + u * sin + v * cos)}`
    const half = size / 2
    const wide = size * 0.32
    return `M${at(-half, 0)}Q${at(0, -wide)} ${at(half, 0)}Q${at(0, wide)} ${at(-half, 0)}Z`
}

function dot(x: number, y: number, r: number): string {
    if (r <= 0) return ''
    return `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(r * 2)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-r * 2)} 0`
}

// The outline of a piece or card on the table, spread out by `grow`.
export function loop(centre: Point, outline: Outline, view: BoardView, grow: number): string {
    if (outline.kind === 'round') {
        const rx = outline.reach + grow
        const ry = rx * view.tilt
        return `M${round(centre.x - rx)} ${round(centre.y)}a${round(rx)} ${round(ry)} 0 1 0 ${round(rx * 2)} 0a${round(rx)} ${round(ry)} 0 1 0 ${round(-rx * 2)} 0`
    }
    // A card's corners rounded by how far the ring has spread, turned as the card lies and
    // laid back with the table.
    const halfWidth = outline.width / 2 + grow
    const halfHeight = outline.height / 2 + grow
    const corner = Math.min(halfWidth, halfHeight, 6 + grow)
    const turn = (outline.turn * Math.PI) / 180
    const points: Point[] = []
    const corners = [
        { x: halfWidth - corner, y: -halfHeight + corner, from: -Math.PI / 2 },
        { x: halfWidth - corner, y: halfHeight - corner, from: 0 },
        { x: -halfWidth + corner, y: halfHeight - corner, from: Math.PI / 2 },
        { x: -halfWidth + corner, y: -halfHeight + corner, from: Math.PI }
    ]
    for (const { x, y, from } of corners) {
        for (let step = 0; step <= 4; step++) {
            const angle = from + (step / 4) * (Math.PI / 2)
            points.push({ x: x + corner * Math.cos(angle), y: y + corner * Math.sin(angle) })
        }
    }
    return (
        points
            .map(({ x, y }, index) => {
                const tx = x * Math.cos(turn) - y * Math.sin(turn)
                const ty = x * Math.sin(turn) + y * Math.cos(turn)
                return `${index === 0 ? 'M' : 'L'}${round(centre.x + tx)} ${round(centre.y + ty * view.tilt)}`
            })
            .join('') + 'Z'
    )
}

function outlineReach(outline: Outline): number {
    return outline.kind === 'round' ? outline.reach : Math.min(outline.width, outline.height) / 2
}

// When a piece eased along its way by `ease` passes `along` of it, as a share of its time.
function passing(ease: (t: number) => number, along: number): number {
    let low = 0
    let high = 1
    for (let step = 0; step < 16; step++) {
        const middle = (low + high) / 2
        if (ease(middle) < along) low = middle
        else high = middle
    }
    return (low + high) / 2
}

function midpoint(a: Point, b: Point): Point {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function easeOut(t: number): number {
    return 1 - (1 - t) ** 2
}

function easeIn(t: number): number {
    return t * t
}

function round(value: number): number {
    return Math.round(value * 10) / 10
}

// The same scatter every time a step plays, so a replay looks as the move did.
function seeded(seed: number): () => number {
    let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1
    return () => {
        state = (state * 16807) % 2147483647
        return (state - 1) / 2147483646
    }
}
