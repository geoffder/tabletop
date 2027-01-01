<script lang="ts">
    import {
        Facing,
        isMoveZodiac,
        isRollZodiac,
        PyramidSize,
        SEGMENTS,
        segmentPower,
        signName
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { tick } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import { prefersReducedMotion } from 'svelte/motion'
    import { MediaQuery } from 'svelte/reactivity'
    import { gsap } from 'gsap'
    import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
    import type { HydratedGnosticaGameState } from '@tabletop/gnostica'
    import { ANIMATED_KINDS } from '@tabletop/card-territory-ui'
    import { TEMPO } from '@tabletop/card-territory-ui'
    import { INK, put } from '@tabletop/card-territory-ui'
    import { powerTint } from '$lib/board/cardFaces.js'
    import { zodiacGlyph } from '$lib/board/zodiac.js'
    import { asPyramidColor, poseOfFacing } from '$lib/board/placement.js'
    import { lookBox, lookFor } from '@tabletop/card-territory-ui'
    import { FLAT_VIEW } from '@tabletop/card-territory-ui'
    import { lookUrl } from '@tabletop/card-territory-ui'
    import { compose, drawDie, restingOn, turning } from '$lib/board/d12.js'
    import { wheelSpots, type WheelSpot } from '$lib/board/wheelStacks.js'
    import { PYRAMID_HEIGHT } from '@tabletop/card-territory-ui'
    import { TILTED_VIEW } from '@tabletop/card-territory-ui'
    import type { Color, GameAction } from '@tabletop/common'

    // The Star Wheel: the twelve signs in their suits' colours (as the power coins pencil them),
    // each colour's zodiac pyramid on its sign, and the twelve-sided die in the hub showing the
    // last roll. Tapping a sign moves the acting colour's pyramid there. On a narrow table the
    // wheel sits small over the board's corner: a tap opens it, and a tap off it or Escape
    // shrinks it again. It opens of itself while the zodiac pyramid is to move, no taller than the
    // board's room (GameTable), so the hand never cuts it off.
    let { interactive = false }: { interactive?: boolean } = $props()

    const session = getGameSession()
    const segments = Array.from({ length: SEGMENTS }, (_, index) => index + 1)

    const INNER = 25
    const OUTER = 49.5
    const GLYPH_R = 40.5
    const DIE_R = 16.5

    function tintOf(segment: number): string {
        return powerTint(segmentPower(segment)) ?? INK
    }

    // The wheel's own segments a little deeper than the coins' pencil, to sit on the table.
    function deepen(hex: string, amount: number): string {
        const channel = (at: number) =>
            Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - amount))
                .toString(16)
                .padStart(2, '0')
        return `#${channel(1)}${channel(3)}${channel(5)}`
    }

    function point(radius: number, angle: number) {
        return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`
    }

    function arc(segment: number, inner: number, outer: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return `M${point(inner, start)} L${point(outer, start)} A${outer} ${outer} 0 0 1 ${point(outer, end)} L${point(inner, end)} A${inner} ${inner} 0 0 0 ${point(inner, start)} Z`
    }

    // A segment's outline drawn inside it, its middle on the radii near and far and a distance
    // in from each fret.
    function insetArc(segment: number, near: number, far: number, by: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        // Points on the lines a distance in from each fret.
        const from = (radius: number) => start + Math.asin(by / radius)
        const to = (radius: number) => end - Math.asin(by / radius)
        return `M${point(near, from(near))} L${point(far, from(far))} A${far} ${far} 0 0 1 ${point(far, to(far))} L${point(near, to(near))} A${near} ${near} 0 0 0 ${point(near, from(near))} Z`
    }

    function centreOf(segment: number, radius: number) {
        const angle = ((segment - 0.5) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
    }

    // How far round from the top a segment's middle is, in degrees.
    function angleOf(segment: number) {
        return ((segment - 0.5) / SEGMENTS) * 360
    }

    // The die: dark enamel, its edges and signs picked out in gold and cream, seen from above
    // as the wheel is, lit from the upper left.
    const DIE_DARK = '#100a1e'
    const DIE_LIGHT = '#5d4b94'
    function faceFill(light: number): string {
        const channel = (at: number) =>
            Math.round(
                parseInt(DIE_DARK.slice(at, at + 2), 16) * (1 - light) +
                    parseInt(DIE_LIGHT.slice(at, at + 2), 16) * light
            )
                .toString(16)
                .padStart(2, '0')
        return `#${channel(1)}${channel(3)}${channel(5)}`
    }
    // Each roll lies at its own slight angle, as a die thrown does.
    function yawOf(sign: number): number {
        return ((((sign * 37) % 21) - 10) * Math.PI) / 180
    }
    const POOL = Array.from({ length: SEGMENTS }, (_, index) => index)
    // The shadow falls down and right of the die, further as it rises.
    const SHADOW = { x: 1.3, y: 1.8 }

    // The wheel in relief, as a roulette wheel: a raised rim, raised frets between the signs and a
    // raised lip round the hub's bowl, lit from the upper left. Gradients, not filters.
    const id = $props.id()
    const FRETS = segments.map((segment) => {
        const angle = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        // Run on under the hub's lip and into the rim, clipped at the rim's edge so the fret, its
        // shadow and its shine all end there together.
        return `M${point(INNER - 1, angle)} L${point(OUTER + 1, angle)}`
    })

    // Each zodiac pyramid stands as the board draws a small one, its look's middle on its spot.
    const MARKER_HEIGHT = 13
    function markerLook(color: Color) {
        const look = lookFor(
            session.view,
            asPyramidColor(color),
            PyramidSize.Small,
            poseOfFacing(Facing.Up)
        )
        const href = look && lookUrl(look)
        if (!look || !href) return undefined
        const box = lookBox(look)
        const scale = MARKER_HEIGHT / box.height
        return {
            href,
            x: -box.width * scale * 0.5,
            y: -box.height * scale * 0.5,
            width: box.width * scale,
            height: box.height * scale
        }
    }

    // The state the pyramids are drawn from while a move plays, and the moves that reached it,
    // so one newly placed is there to drop in; any new state shown takes over from them.
    let shown: HydratedGnosticaGameState | undefined = $derived.by(() => {
        void session.gameState
        return undefined
    })
    let shownActions: readonly GameAction[] | undefined = $derived.by(() => {
        void session.gameState
        return undefined
    })
    // Pyramids on the move are drawn over the others at their height, which they hop over.
    let aloft: ReadonlySet<number> = $derived.by(() => {
        void session.gameState
        return new Set<number>()
    })

    // Where each pyramid stands on its sign: alone in the middle, two side by side, more
    // standing on one another (`board/wheelStacks.ts`).
    function spotsFor(state: HydratedGnosticaGameState, actions: readonly GameAction[]) {
        const arrivals = actions
            .filter(isMoveZodiac)
            .map(({ factionId, segment }) => ({ factionId, segment }))
        const present = new Map<number, number>()
        for (const faction of state.factions) {
            const sign = faction.zodiac?.segment
            if (sign !== undefined && faction.isActive()) {
                present.set(faction.id, sign)
            }
        }
        return wheelSpots(arrivals, present)
    }
    // A sign's three places, out from the hub and across (clockwise), in the wheel's units: the
    // first where a pyramid alone stands, near the hub, the other two either side of the glyph
    // in the sign's wide part.
    const PLACES = [
        { out: 31.5, across: 0 },
        { out: 43, across: 7 },
        { out: 43, across: -7 }
    ]
    // One standing on another nests over it as players stack them, its own height's 0.3 above it
    // (as Homeworlds nests a pyramid on one of its size), seen from the near side even when the
    // board is seen from above.
    const NEST_RISE = $derived.by(() => {
        const color = session.gameState.factions[0]?.color
        const look =
            color &&
            lookFor(session.view, asPyramidColor(color), PyramidSize.Small, poseOfFacing(Facing.Up))
        const scale = look ? MARKER_HEIGHT / lookBox(look).height : 0.2
        return 0.3 * PYRAMID_HEIGHT[PyramidSize.Small] * TILTED_VIEW.rise * scale
    })
    // Each pyramid is drawn upright, so which way up its sign is decides how far across it can
    // stand: each place beside the glyph is drawn in towards it as far as keeps the pyramid's
    // lower half clear of the sign's frets. Its top may lean over a fret into the next sign. The
    // lower half, about its look's middle: its sides at half height, the corners of its widest
    // row and its near corner (its shadow falls to the right, over the fret if it must).
    const BASE = [
        { x: -5.35, y: -0.7 },
        { x: 1.2, y: -0.7 },
        { x: -5.4, y: 2.2 },
        { x: 2.9, y: 2.2 },
        { x: -3.3, y: 5.6 }
    ]
    // From the fret's middle line: past its width and its shadow.
    const FRET_CLEAR = 1.4
    function clearOfFrets(segment: number, out: number, across: number) {
        const middle = (((segment - 0.5) / SEGMENTS) * 2 - 0.5) * Math.PI
        const turn = Math.atan2(across, out)
        const radius = Math.hypot(out, across)
        const x = Math.cos(middle + turn) * radius
        const y = Math.sin(middle + turn) * radius
        const half = Math.PI / SEGMENTS
        return [-1, 1].every((side) => {
            const edge = middle + side * half
            return BASE.every((corner) => {
                const cx = x + corner.x
                const cy = y + corner.y
                return -side * (Math.cos(edge) * cy - Math.sin(edge) * cx) >= FRET_CLEAR
            })
        })
    }
    const fitted = new Map<string, number>()
    function acrossOn(segment: number, place: number) {
        const { out, across } = PLACES[place] ?? { out: 31.5, across: 0 }
        if (across === 0) return 0
        const key = `${segment}:${place}`
        let fit = fitted.get(key)
        if (fit === undefined) {
            fit = across
            while (Math.abs(fit) > 1 && !clearOfFrets(segment, out, fit)) fit *= 0.97
            fitted.set(key, fit)
        }
        return fit
    }

    // Round the wheel at an angle and out from the hub, standing at a height up the screen.
    type Pose = { angle: number; radius: number; base: number }
    function poseOf(spot: WheelSpot): Pose {
        const out = PLACES[spot.place]?.out ?? 31.5
        const across = acrossOn(spot.segment, spot.place)
        return {
            angle: angleOf(spot.segment) + (Math.atan2(across, out) * 180) / Math.PI,
            radius: Math.hypot(out, across),
            base: spot.level * NEST_RISE
        }
    }
    // How near the viewer a pyramid's stack stands: nearer ones draw over those behind.
    function nearness(pose: Pose) {
        return -Math.cos((pose.angle * Math.PI) / 180) * pose.radius
    }

    const spots = $derived(spotsFor(shown ?? session.gameState, shownActions ?? session.actions))
    const markers = $derived(
        (shown ?? session.gameState).factions
            .flatMap((faction) => {
                const spot = spots.get(faction.id)
                return spot
                    ? [{ faction, look: markerLook(faction.color), pose: poseOf(spot) }]
                    : []
            })
            // Those hopping over the rest, then those nearer the viewer over those behind, and
            // those standing on others over them.
            .toSorted(
                (a, b) =>
                    Number(aloft.has(a.faction.id)) - Number(aloft.has(b.faction.id)) ||
                    nearness(a.pose) - nearness(b.pose) ||
                    (spots.get(a.faction.id)?.level ?? 0) - (spots.get(b.faction.id)?.level ?? 0)
            )
    )

    // The die shows the last roll, shown ahead of the state as the die lands (Pattern C).
    let face = $derived.by(() => {
        for (let index = session.actions.length - 1; index >= 0; index -= 1) {
            const action = session.actions[index]
            if (isRollZodiac(action) && action.metadata) return action.metadata.roll
        }
        return undefined
    })

    // A zodiac pyramid placed drops onto its sign and bounces; one moved hops sign by sign round
    // the wheel to its new one, upright all the way, and lands with a bounce. One landing under
    // another sees that one hop up and come down on it. As History steps or Undo takes a move
    // back it makes one quick hop the short way.
    const markerNodes = new Map<number, SVGGElement>()
    function marker(factionId: number, pose: Pose): Attachment<SVGGElement> {
        return (node) => {
            poseMarker(node, pose)
            markerNodes.set(factionId, node)
            return () => {
                if (markerNodes.get(factionId) === node) markerNodes.delete(factionId)
            }
        }
    }
    // A pyramid round the wheel at an angle, standing at a height up the screen, raised `up`
    // off it and larger as it nears the viewer.
    function poseMarker(node: SVGGElement, pose: Pose, up = 0, opacity = 1) {
        const spoke = node.firstElementChild
        const lift = spoke?.firstElementChild
        if (!(spoke instanceof SVGElement) || !(lift instanceof SVGElement)) return
        put(node, 'transform', `rotate(${pose.angle.toFixed(2)})`)
        put(
            spoke,
            'transform',
            `translate(0 ${(-pose.radius).toFixed(2)}) rotate(${(-pose.angle).toFixed(2)})`
        )
        put(
            lift,
            'transform',
            `translate(0 ${(-pose.base - up).toFixed(2)}) scale(${(1 + up * HOP_GROW).toFixed(3)})`
        )
        put(lift, 'opacity', opacity.toFixed(2))
    }
    function restingPose(node: SVGGElement): Pose {
        return {
            angle: Number(node.dataset.angle),
            radius: Number(node.dataset.radius),
            base: Number(node.dataset.base)
        }
    }
    function between(from: Pose, to: Pose, along: number): Pose {
        return {
            angle: from.angle + (to.angle - from.angle) * along,
            radius: from.radius + (to.radius - from.radius) * along,
            base: from.base + (to.base - from.base) * along
        }
    }
    const HOP_PEAK = 7
    const HOP_GROW = 0.025
    const DROP_LIFT = 26
    const BOUNCE = 3

    // Lands at a pose from a height: down, a bounce and a smaller one. The bounces last as long
    // after a hop as after a fall.
    function land(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        pose: Pose,
        at: number,
        fall = 0,
        from = 0,
        fade?: { opacity: number }
    ) {
        const height = { up: from }
        const draw = () => poseMarker(node, pose, height.up, fade?.opacity ?? 1)
        const hop = dropTime(false) * 0.3
        const small = hop * 0.6
        const to = (up: number, duration: number, ease: string, start: number) =>
            timeline.to(height, { up, duration, ease, onUpdate: draw }, start)
        if (fall > 0) to(0, fall, 'power2.in', at)
        to(BOUNCE, hop, 'power2.out', at + fall)
        to(0, hop, 'power2.in', at + fall + hop)
        to(BOUNCE * 0.3, small, 'power2.out', at + fall + 2 * hop)
        to(0, small, 'power2.in', at + fall + 2 * hop + small)
        return draw
    }

    function dropTime(quick: boolean) {
        return quick ? 0.18 : 0.32 * TEMPO
    }
    // Returns when it touches down.
    function dropIn(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        pose: Pose,
        quick: boolean
    ): number {
        const time = dropTime(quick)
        const fade = { opacity: 0 }
        if (quick) {
            const height = { up: DROP_LIFT }
            const draw = () => poseMarker(node, pose, height.up, fade.opacity)
            draw()
            timeline.to(height, { up: 0, duration: time, ease: 'power2.in', onUpdate: draw }, 0)
            timeline.to(fade, { opacity: 1, duration: time * 0.4, ease: 'none', onUpdate: draw }, 0)
            return time
        }
        const draw = land(timeline, node, pose, 0, time, DROP_LIFT, fade)
        draw()
        timeline.to(fade, { opacity: 1, duration: time * 0.4, ease: 'none', onUpdate: draw }, 0)
        return time
    }

    function hopsFor(change: number, quick: boolean) {
        return quick ? 1 : Math.max(1, Math.round(Math.abs(change) / (360 / SEGMENTS)))
    }
    function hopTime(quick: boolean) {
        return quick ? 0.18 : 0.3 * TEMPO
    }

    // One hop from a pose to another, clearing `peak` over the higher of the two.
    function hopTo(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        from: Pose,
        to: Pose,
        at: number,
        duration: number,
        peak: number,
        ease = 'power1.inOut'
    ) {
        const hop = { t: 0 }
        const clear = Math.abs(to.base - from.base) * 0.5 + peak
        timeline.to(
            hop,
            {
                t: 1,
                duration,
                ease,
                onUpdate: () =>
                    poseMarker(node, between(from, to, hop.t), 4 * hop.t * (1 - hop.t) * clear)
            },
            at
        )
    }

    // Hops sign by sign the way it turns, over any sign another pyramid stands on in one longer,
    // higher hop rather than landing on it, and lands with a bounce. Returns when it touches
    // down on its new sign.
    function hopRound(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        was: number,
        sign: number,
        change: number,
        from: Pose,
        to: Pose,
        quick: boolean,
        occupied: ReadonlySet<number>
    ): number {
        const steps = hopsFor(change, quick)
        const turn = Math.sign(change) || 1
        // Round the short way between the signs, and across from its place on the one to its
        // place on the other.
        const across = to.angle - angleOf(sign)
        const end = { ...to, angle: angleOf(was) + change + across }
        const stops: number[] = []
        for (let step = 1; step <= steps; step += 1) {
            const passing = ((((was - 1 + turn * step) % SEGMENTS) + SEGMENTS) % SEGMENTS) + 1
            if (step === steps || quick || !occupied.has(passing)) stops.push(step)
        }
        poseMarker(node, from)
        let at = 0
        let before = 0
        for (const stop of stops) {
            const span = stop - before
            const duration = hopTime(quick) * (1 + 0.45 * (span - 1))
            const peak = HOP_PEAK * (1 + 0.5 * (span - 1))
            hopTo(
                timeline,
                node,
                between(from, end, before / steps),
                between(from, end, stop / steps),
                at,
                duration,
                peak
            )
            at += duration
            before = stop
        }
        if (!quick) land(timeline, node, end, at)
        return at
    }

    const restingFaces = $derived(drawDie(restingOn(face ?? 1, yawOf(face ?? 1)), FLAT_VIEW, DIE_R))

    // The die drops into the hub tumbling, bounces and comes to rest on the roll; a roll that
    // matches the roller's sign lights that sign.
    let restingNode: SVGGElement | undefined
    let tumblingNode: SVGGElement | undefined
    let shadowNode: SVGCircleElement | undefined
    let matchNode: SVGPathElement | undefined
    const matchAt: Attachment<SVGPathElement> = (element) => {
        matchNode = element
        return () => {
            if (matchNode === element) matchNode = undefined
        }
    }
    const restingAt: Attachment<SVGGElement> = (element) => {
        restingNode = element
        return () => {
            if (restingNode === element) restingNode = undefined
        }
    }
    const tumblingAt: Attachment<SVGGElement> = (element) => {
        tumblingNode = element
        return () => {
            if (tumblingNode === element) tumblingNode = undefined
        }
    }
    // Placed by code alone, as it moves with the die when it rolls.
    const shadowAt: Attachment<SVGCircleElement> = (element) => {
        element.setAttribute('transform', `translate(${SHADOW.x} ${SHADOW.y})`)
        shadowNode = element
        return () => {
            if (shadowNode === element) shadowNode = undefined
        }
    }
    function rest() {
        restingNode?.setAttribute('opacity', '1')
        tumblingNode?.setAttribute('opacity', '0')
        tumblingNode?.setAttribute('transform', '')
        shadowNode?.setAttribute('transform', `translate(${SHADOW.x} ${SHADOW.y})`)
        matchNode?.setAttribute('opacity', '0')
    }

    let running: gsap.core.Timeline | undefined
    let moved: SVGGElement[] = []
    // The dock, opened on the timeline for a roll on a narrow table.
    let dock: HTMLDivElement | undefined
    const DOCK_OPEN = 0.18
    function stop() {
        running?.kill()
        running = undefined
        if (dock) gsap.set(dock, { clearProps: 'width,height,transition' })
        for (const node of moved) poseMarker(node, restingPose(node))
        moved = []
        rest()
    }

    function roll(timeline: gsap.core.Timeline, rolled: number, matched: boolean, at: number) {
        const tumbling = tumblingNode
        if (!tumbling) return
        const polygons = [...tumbling.querySelectorAll('polygon')]
        const glyphs = [...tumbling.querySelectorAll('path')]
        const time = 1.1 * TEMPO
        const landing = restingOn(rolled, yawOf(rolled))
        const axis: [number, number, number] = [Math.cos(rolled), Math.sin(rolled), 0.6]
        const spins = Math.PI * 2 * 2.6
        const tumble = { progress: 0 }
        const draw = () => {
            const p = tumble.progress
            const spin = spins * (1 - p) ** 2.4
            const faces = drawDie(compose(landing, turning(axis, spin)), FLAT_VIEW, DIE_R)
            // Thrown in from above, it bounces twice: nearer, it shows larger and its shadow
            // falls further off.
            const hop = (1 - p) ** 1.6 * Math.abs(Math.cos(Math.PI * 2.5 * p))
            put(tumbling, 'transform', `scale(${(1 + 0.45 * hop).toFixed(3)})`)
            if (shadowNode)
                put(
                    shadowNode,
                    'transform',
                    `translate(${(SHADOW.x * (1 + 4 * hop)).toFixed(2)} ${(SHADOW.y * (1 + 4 * hop)).toFixed(2)}) scale(${(1 + 0.25 * hop).toFixed(3)})`
                )
            polygons.forEach((polygon, index) => {
                const drawn = faces[index]
                const glyph = glyphs[index]
                if (!drawn) {
                    put(polygon, 'display', 'none')
                    if (glyph) put(glyph, 'display', 'none')
                    return
                }
                put(polygon, 'display', 'inline')
                put(polygon, 'points', drawn.points)
                put(polygon, 'fill', faceFill(drawn.light))
                if (!glyph) return
                if (!drawn.glyph) {
                    put(glyph, 'display', 'none')
                    return
                }
                put(glyph, 'display', 'inline')
                put(glyph, 'd', zodiacGlyph(drawn.sign))
                put(glyph, 'transform', drawn.glyph)
            })
        }
        const begin = () => {
            face = rolled
            draw()
            restingNode?.setAttribute('opacity', '0')
            tumbling.setAttribute('opacity', '1')
        }
        if (at === 0) begin()
        else timeline.call(begin, [], at)
        timeline.to(tumble, { progress: 1, duration: time, ease: 'none', onUpdate: draw }, at)
        timeline.call(rest, [], at + time)
        if (matched && matchNode) {
            matchNode.setAttribute('d', arc(rolled, INNER - 1, OUTER + 1.5))
            timeline.fromTo(
                matchNode,
                { opacity: 0 },
                { opacity: 1, duration: 0.22 * TEMPO, yoyo: true, repeat: 3, ease: 'sine.inOut' },
                at + time
            )
        }
    }

    const travel: Attachment = () => {
        const listener = async ({
            kind,
            from,
            to,
            action,
            animationContext
        }: TransitionStep<HydratedGnosticaGameState, AnimationContext>) => {
            const held = holding
            const wasOpen = open
            stop()
            clearTimeout(lingering)
            if (!from || !ANIMATED_KINDS.has(kind) || prefersReducedMotion.current) {
                holding = false
                return
            }
            const quick = action === undefined
            const rolling = isRollZodiac(action) && action.metadata !== undefined
            const journeys = to.factions.flatMap((faction) => {
                const was = from.factions.find((other) => other.id === faction.id)?.zodiac?.segment
                const sign = faction.zodiac?.segment
                if (sign === undefined || was === sign) return []
                return [{ id: faction.id, was, sign }]
            })
            const actions = shownActions ?? session.actions
            const reached =
                action && !actions.some((each) => each.id === action.id)
                    ? [...actions, action]
                    : actions
            const before = spotsFor(from, actions)
            const after = spotsFor(to, reached)
            // A pyramid newly placed is drawn only once the incoming state has rendered, and
            // those on the move over the rest.
            shown = to
            shownActions = reached
            // Those on the move, and those hopping up onto one landing under them.
            const movers = new Set(journeys.map(({ id }) => id))
            aloft = new Set([
                ...movers,
                ...[...after]
                    .filter(([id, spot]) => {
                        const start = before.get(id)
                        return start?.segment === spot.segment && spot.level > start.level
                    })
                    .map(([id]) => id)
            ])
            // On a narrow table the wheel opened for a move stays open until the pyramid has
            // landed, and the wheel opens for the roll: on the timeline, the die thrown once it
            // has opened.
            const closedSize = dock?.offsetWidth ?? 0
            const opening = narrow.current && !wasOpen && rolling && dock !== undefined
            if (opening && dock) dock.style.transition = 'none'
            holding = narrow.current && ((held && journeys.length > 0) || rolling)
            await tick()
            const timeline = gsap.timeline()
            const occupied = new Set(
                [...after].filter(([id]) => !movers.has(id)).map(([, spot]) => spot.segment)
            )
            // When a pyramid touches down on each sign.
            const arrivals = new Map<number, number>()
            for (const { id, was, sign } of journeys) {
                const node = markerNodes.get(id)
                const spot = after.get(id)
                if (!node || !spot) continue
                moved.push(node)
                const to = poseOf(spot)
                const start = before.get(id)
                if (was === undefined || !start) {
                    arrivals.set(sign, dropIn(timeline, node, to, quick))
                    continue
                }
                let change = angleOf(sign) - angleOf(was)
                if (change > 180) change -= 360
                if (change <= -180) change += 360
                arrivals.set(
                    sign,
                    hopRound(timeline, node, was, sign, change, poseOf(start), to, quick, occupied)
                )
            }
            // Those staying on a sign another lands on or leaves make room or close up: one
            // landed under hops up as it comes and down onto it, one left above another gone
            // drops onto what is below, one beside steps across.
            for (const [id, spot] of after) {
                const node = markerNodes.get(id)
                const start = before.get(id)
                if (!node || !start || movers.has(id) || quick) continue
                const from = poseOf(start)
                const to = poseOf(spot)
                if (Math.abs(from.angle - to.angle) < 0.01 && from.base === to.base) continue
                moved.push(node)
                poseMarker(node, from)
                const arriving = arrivals.get(spot.segment)
                const time = hopTime(false)
                const across = Math.abs(from.angle - to.angle) >= 0.01
                if (spot.level > start.level) {
                    const up = time * 1.4
                    const at = Math.max(0, (arriving ?? 0) - up * 0.55)
                    hopTo(timeline, node, from, to, at, up, HOP_PEAK * 0.6, 'none')
                    land(timeline, node, to, at + up)
                } else if (spot.level < start.level && across) {
                    const at = arriving === undefined ? time * 0.4 : arriving
                    hopTo(timeline, node, from, to, at, time, HOP_PEAK * 0.4)
                    land(timeline, node, to, at + time)
                } else if (spot.level < start.level && to.base < from.base) {
                    const at = arriving === undefined ? time * 0.4 : arriving
                    const height = { up: from.base - to.base }
                    const draw = () => poseMarker(node, to, height.up)
                    timeline.to(
                        height,
                        { up: 0, duration: time * 0.8, ease: 'power2.in', onUpdate: draw },
                        at
                    )
                    land(timeline, node, to, at + time * 0.8)
                } else {
                    const at = arriving === undefined ? 0 : Math.max(0, arriving - time * 0.7)
                    const slide = { t: 0 }
                    timeline.to(
                        slide,
                        {
                            t: 1,
                            duration: time,
                            ease: 'power2.inOut',
                            onUpdate: () => poseMarker(node, between(from, to, slide.t))
                        },
                        at
                    )
                }
            }
            if (rolling && isRollZodiac(action) && action.metadata) {
                const rolled = action.metadata.roll
                const roller = to.factions.find((faction) => faction.id === action.factionId)
                let thrown = 0
                if (opening && dock) {
                    const openSize = dock.offsetWidth
                    timeline.fromTo(
                        dock,
                        { width: closedSize, height: closedSize },
                        {
                            width: openSize,
                            height: openSize,
                            duration: DOCK_OPEN,
                            ease: 'power1.out',
                            clearProps: 'width,height,transition'
                        },
                        0
                    )
                    thrown = DOCK_OPEN
                }
                roll(timeline, rolled, roller?.zodiac?.segment === rolled, thrown)
            }
            running = timeline
            animationContext.actionTimeline.add(timeline, 0)
            animationContext.afterAnimations(() => {
                running = undefined
                moved = []
                // Left open a moment to show where the pyramid or the die came to rest.
                if (holding) {
                    lingering = setTimeout(() => (holding = false), LINGER * TEMPO * 1000)
                }
            })
        }
        session.addGameStateChangeListener(listener)
        return () => {
            session.removeGameStateChangeListener(listener)
            clearTimeout(lingering)
            stop()
        }
    }

    // Small over the board on a narrow table. The player's own opening or closing holds until
    // the zodiac pyramid next comes to move or has moved.
    const narrow = new MediaQuery('max-width: 639px')
    // Choosable signs are outlined 2 px wide on screen, as cards and the board's marks are, the
    // line running a hair clear of the frets and the hub's lip and flush with the rim's dark
    // edge. Half the line in wheel units: 1.25 px a unit at 132 px wide, about 2.8 opened on a
    // phone.
    const halfMark = $derived(narrow.current ? 0.36 : 0.8)
    const MARK_GAP = 0.25
    const markPath = $derived((segment: number) =>
        insetArc(
            segment,
            INNER + 0.2 + MARK_GAP + halfMark,
            OUTER - halfMark,
            0.55 + MARK_GAP + halfMark
        )
    )

    // The player's own opening or closing, forgotten as the zodiac pyramid comes to move and
    // once it has moved, so one made before never shuts the wheel on a move: it holds only while
    // the wheel is as interactive as it was, in the position it was made in.
    let choiceMade: { value: boolean; at: string } | undefined = $state()
    const choiceAt = $derived(`${interactive}|${session.gameState.actionCount}`)
    const choice = $derived(choiceMade?.at === choiceAt ? choiceMade.value : undefined)
    let holding = $state(false)
    let lingering: ReturnType<typeof setTimeout> | undefined
    const LINGER = 0.9
    const open = $derived(!narrow.current || holding || (choice ?? interactive))
    function moveTo(segment: number) {
        if (!session.zodiacOptions.includes(segment)) return
        holding = narrow.current
        session.moveZodiac(segment)
    }
    function endHold() {
        clearTimeout(lingering)
        holding = false
    }
    function setOpen(value: boolean) {
        endHold()
        choiceMade = { value, at: choiceAt }
    }
    const closeOnTapOff: Attachment<HTMLElement> = (node) => {
        const away = (event: PointerEvent) => {
            if (!narrow.current || !open) return
            if (event.target instanceof Node && node.contains(event.target)) return
            // A tap while the wheel is held open to show a move or roll only lets it go: the
            // device may be passing to the next player, whose move it then stays open for.
            if (holding) endHold()
            else setOpen(false)
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && narrow.current && open) setOpen(false)
        }
        window.addEventListener('pointerdown', away, true)
        window.addEventListener('keydown', escape)
        return () => {
            window.removeEventListener('pointerdown', away, true)
            window.removeEventListener('keydown', escape)
        }
    }
</script>

<div
    class="dock"
    class:small={!open}
    class:narrow={narrow.current}
    bind:this={dock}
    {@attach closeOnTapOff}
>
    <svg class="wheel" viewBox="-53 -53 106 106" aria-label="Star Wheel" {@attach travel}>
        <defs>
            <linearGradient
                id="{id}-raised"
                x1="0.1"
                y1="0.1"
                x2="0.9"
                y2="0.9"
                gradientUnits="objectBoundingBox"
            >
                <stop offset="0" stop-color="#f4dc9c"></stop>
                <stop offset="0.45" stop-color="#b48c45"></stop>
                <stop offset="1" stop-color="#4a3416"></stop>
            </linearGradient>
            <linearGradient id="{id}-sunk" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#000" stop-opacity="0.55"></stop>
                <stop offset="0.55" stop-color="#000" stop-opacity="0.1"></stop>
                <stop offset="1" stop-color="#fff" stop-opacity="0.08"></stop>
            </linearGradient>
            <radialGradient id="{id}-pocket" r={OUTER} cx="0" cy="0" gradientUnits="userSpaceOnUse">
                <stop offset={INNER / OUTER} stop-color="#000" stop-opacity="0.45"></stop>
                <stop offset={(INNER + 5) / OUTER} stop-color="#000" stop-opacity="0"></stop>
                <stop offset={(OUTER - 4) / OUTER} stop-color="#000" stop-opacity="0"></stop>
                <stop offset="1" stop-color="#000" stop-opacity="0.4"></stop>
            </radialGradient>
            <radialGradient id="{id}-bowl" r={INNER} cx="0" cy="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stop-color="#3a2c5e"></stop>
                <stop offset="0.75" stop-color="#21183a"></stop>
                <stop offset="1" stop-color="#0d0818"></stop>
            </radialGradient>
            <clipPath id="{id}-well">
                <circle r={OUTER + 0.4}></circle>
            </clipPath>
        </defs>
        <circle r="52.5" class="rim" fill="url(#{id}-raised)"></circle>
        <circle r={OUTER + 0.4} class="rim-inside"></circle>
        {#each segments as segment (segment)}
            {@const choosable = interactive && open && session.zodiacOptions.includes(segment)}
            {@const label = centreOf(segment, GLYPH_R)}
            <path
                class="segment"
                class:choosable
                class:waiting={interactive && !choosable}
                role="button"
                tabindex={choosable ? 0 : -1}
                aria-disabled={!choosable}
                aria-label={signName(segment)}
                d={arc(segment, INNER, OUTER)}
                fill={deepen(tintOf(segment), 0.18)}
                onclick={() => moveTo(segment)}
                onkeydown={(event) => {
                    if (event.key === 'Enter') moveTo(segment)
                }}
            ></path>
            <path
                class="glyph"
                class:waiting={interactive && !choosable}
                d={zodiacGlyph(segment)}
                transform="translate({label.x.toFixed(2)} {label.y.toFixed(2)}) scale(0.44)"
            ></path>
        {/each}
        <g class="relief" clip-path="url(#{id}-well)">
            <circle
                r={(OUTER + INNER) / 2}
                fill="none"
                stroke="url(#{id}-pocket)"
                stroke-width={OUTER - INNER}
            ></circle>
            {#each FRETS as fret, index (index)}
                <path class="fret-shadow" d={fret} transform="translate(0.45 0.6)"></path>
                <path class="fret" d={fret}></path>
                <path class="fret-shine" d={fret} transform="translate(-0.25 -0.3)"></path>
            {/each}
        </g>
        {#each segments as segment (segment)}
            {#if interactive && open && session.zodiacOptions.includes(segment)}
                <path class="choice" d={markPath(segment)}></path>
            {/if}
        {/each}
        <path class="match" opacity="0" {@attach matchAt}></path>
        <circle r={INNER + 0.2} class="lip-shadow" transform="translate(0.6 0.8)"></circle>
        <circle r={INNER + 0.2} fill="url(#{id}-raised)"></circle>
        <circle r={INNER - 2.2} fill="url(#{id}-bowl)"></circle>
        <circle r={INNER - 2.2} fill="url(#{id}-sunk)"></circle>
        {#each markers as { faction, look, pose } (faction.id)}
            <!-- Posed by code alone (poseMarker), at rest and as it moves; the pose at rest is
                 kept on it to come back to. -->
            <g
                data-angle={pose.angle}
                data-radius={pose.radius}
                data-base={pose.base}
                {@attach marker(faction.id, pose)}
            >
                <g>
                    <g>
                        {#if look}
                            <image
                                href={look.href}
                                x={look.x}
                                y={look.y}
                                width={look.width}
                                height={look.height}
                            ></image>
                        {/if}
                    </g>
                </g>
            </g>
        {/each}
        <g
            class="die"
            aria-label={face === undefined ? 'Not rolled yet' : `Rolled ${signName(face)}`}
        >
            <circle class="die-shadow" r={DIE_R * 0.9} {@attach shadowAt}></circle>
            <g {@attach restingAt}>
                {#each restingFaces as drawn (drawn.sign)}
                    <polygon class="die-face" points={drawn.points} fill={faceFill(drawn.light)}
                    ></polygon>
                    {#if face !== undefined && drawn.glyph}
                        <path class="die-glyph" d={zodiacGlyph(drawn.sign)} transform={drawn.glyph}
                        ></path>
                    {/if}
                {/each}
            </g>
            <g opacity="0" {@attach tumblingAt}>
                {#each POOL as index (index)}
                    <polygon class="die-face" display="none"></polygon>
                    <path class="die-glyph" display="none"></path>
                {/each}
            </g>
        </g>
    </svg>
    {#if narrow.current && !open}
        <button
            type="button"
            class="opener"
            aria-label="Open the Star Wheel"
            onclick={() => setOpen(true)}
        ></button>
    {/if}
</div>

<style>
    /* Only the wheel itself takes taps: the board shows through round it. */
    .dock {
        position: relative;
        pointer-events: none;
        width: 132px;
        height: 132px;
        transition:
            width 180ms ease,
            height 180ms ease;
    }

    .dock.narrow {
        --open: min(300px, calc(100vw - 40px), calc(100cqh - 6px));
        width: var(--open);
        height: var(--open);
    }

    .dock.narrow.small {
        width: 52px;
        height: 52px;
    }

    .wheel {
        display: block;
        width: 100%;
        height: 100%;
    }

    .rim {
        stroke: #2a1d0c;
        stroke-width: 0.5;
    }

    .rim-inside {
        fill: #0d0818;
    }

    .relief {
        pointer-events: none;
    }

    .fret-shadow {
        stroke: rgb(0 0 0 / 0.55);
        stroke-width: 1.3;
    }

    .fret {
        stroke: #a07c3a;
        stroke-width: 1.1;
    }

    .fret-shine {
        stroke: #f6e2a8;
        stroke-width: 0.35;
    }

    .lip-shadow {
        fill: rgb(0 0 0 / 0.5);
    }

    .segment {
        stroke: none;
        outline: none;
    }

    .segment.waiting,
    .glyph.waiting {
        fill-opacity: 0.4;
        stroke-opacity: 0.55;
    }

    .segment.choosable {
        cursor: pointer;
    }

    .glyph {
        fill: none;
        stroke: var(--ct-parchment);
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
        paint-order: stroke;
        pointer-events: none;
    }

    .choice {
        fill: none;
        stroke: var(--ct-mark);
        stroke-width: 2px;
        vector-effect: non-scaling-stroke;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .match {
        fill: none;
        stroke: var(--ct-gold);
        stroke-width: 2.4;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .die {
        pointer-events: none;
    }

    .die-shadow {
        fill: rgb(0 0 0 / 0.42);
    }

    .die-face {
        stroke: #d6b568;
        stroke-width: 0.5;
        stroke-linejoin: round;
    }

    .die-glyph {
        fill: none;
        stroke: #efe6d0;
        stroke-width: 2.8;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .rim,
    .segment,
    .opener {
        pointer-events: auto;
    }

    .opener {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        cursor: pointer;
    }
</style>
