import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import { isPlaceStick, type HydratedMinoaGameState, type Stick } from '@tabletop/minoa'
import type { MinoaGameSession, MoveInterrupter } from '$lib/model/session.svelte.js'
import { StickPose, type StickPart } from './stickPose.js'
import { CARD, DROP, FEED, FLOOD, GRIND, JET_FLOW, QUICK, SPLASH } from './motion.js'
import { lineEndsOnPlane, lineMiddle, SPACING, WALL } from '$lib/board/geometry.js'
import { LOOK_DESIGN } from '$lib/board/stickLooks.js'
import { gritRing } from '$lib/board/sticks.js'
import { floodedBy, poolsOf, type DrawnPool } from '$lib/board/water.js'
import { jetShape, type Jet } from '$lib/board/pool.js'
import { WATER_LEVEL } from '$lib/board/geometry.js'
import { TRIAL } from '$lib/board/trial.js'

// A page load, a sync with the server or a switch of view shows the board as it is, unmoved.
const ANIMATED_KINDS: ReadonlySet<TransitionKind> = new Set<TransitionKind>([
    'own-action',
    'other-action',
    'undo',
    'history',
    'exploration'
])

// The sticks that fill the edge follow the placed one, one after another round the board.
const FILL = { start: 0.16, gap: 0.045 }
const MARK_FADE = 0.2
// Drawing the board's step before its motion starts may take a frame; the motion is placed at
// most this late on its timeline, so a longer draw skips only the part of its start past this.
const DRAW_WAIT = 0.01

type Timeline = gsap.core.Timeline
type Step = TransitionStep<HydratedMinoaGameState, AnimationContext>
// How a move comes to land: at its end; stopped by a toggle, its state still to be shown; or
// stopped by a switch of view, which shows another state instead.
type Landing = 'ended' | 'interrupted' | 'abandoned'

export type PoolRole = 'wrap' | 'surface' | 'under' | 'fade' | 'jet' | 'splash' | 'blob' | 'feed'

export class BoardAnimator implements MoveInterrupter {
    // While a move plays, the sticks it draws: those it starts from and those it adds.
    private moving: { sticks: Stick[]; pools: DrawnPool[] } | undefined = $state.raw()
    // The state a move landed on, shown until the state it started from is replaced. A replay
    // plays several actions before the visible state catches up, so each animated action leaves
    // the board as it ended until that state lands.
    private landed: { from: HydratedMinoaGameState; to: HydratedMinoaGameState } | undefined =
        $state.raw()

    private shownBoard: HydratedMinoaGameState = $derived.by(() => {
        const shown = this.session.gameState
        const landed = this.landed
        return landed !== undefined && landed.from === shown ? landed.to : shown
    })

    // The walls a move drops into their slots, throwing up grit and dust as they grind in.
    dropping: Stick[] = $state.raw([])

    // The sticks drawn, in the order they were placed.
    sticks: Stick[] = $derived(this.moving?.sticks ?? this.shownBoard.board.sticks)
    // The sealed regions, each a pool of its owner's colour.
    pools: DrawnPool[] = $derived(this.moving?.pools ?? poolsOf(this.shownBoard))

    private readonly poses = new Map<number, StickPose>()
    private readonly poolNodes = new Map<string, Set<SVGElement>>()
    private readonly jets = new WeakMap<SVGElement, Jet>()
    private readonly gritNodes = new Map<string, Set<SVGElement>>()
    private readonly gritLines = new WeakMap<SVGElement, number>()
    private readonly dustNodes = new Map<string, Set<SVGElement>>()
    private readonly markNodes = new Set<SVGElement>()
    private readonly listener = (step: Step) => this.onGameStateChange(step)
    // The move playing, and how to put the board as it leaves it.
    private motion: Timeline | undefined
    private landMove: ((landing: Landing) => void) | undefined
    // A move stopped by a toggle leaves its choices hidden until the state it started from is
    // replaced: they are that state's, and taps wait for the new one.
    private marksHiddenOn: HydratedMinoaGameState | undefined
    // The state of a presentation a switch of view left behind.
    private abandoned: HydratedMinoaGameState | undefined
    // The landing of a move a switch of view stopped: the switched state's choices stay hidden
    // until the rest of its presentation has run, as taps wait for it.
    private marksWaitFor: ((landing: Landing) => void) | undefined

    constructor(private readonly session: MinoaGameSession) {}

    readonly attach: Attachment = () => {
        this.session.addGameStateChangeListener(this.listener)
        this.session.moveInterrupters.add(this)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.session.moveInterrupters.delete(this)
            this.stop('abandoned')
        }
    }

    // A stick's nodes: its body, which rises and falls, and its shadow on the board.
    part(id: number, part: StickPart): Attachment<SVGGElement> {
        return (node) => {
            const pose = this.poseOf(id)
            pose.nodes[part] = node
            if (!pose.atRest) pose.write()
            return () => {
                if (pose.nodes[part] === node) delete pose.nodes[part]
                if (this.moving !== undefined) return
                if (Object.keys(pose.nodes).length === 0 && pose.atRest) this.poses.delete(id)
            }
        }
    }

    // A part of a pool: the group its flood is clipped by ('wrap'), its surface, which rises
    // ('surface'), what shows under it ('under'), the water at the pieces round it, which comes
    // in as it rises ('fade'), the jets through its notches ('jet', drawn by `jetPart`), the
    // rings splashing where they land ('splash'), the growing front that clips it ('blob'), and,
    // in the pipes trial, a slug of water running down each gate's feed to it ('feed'). Each faded on its own: a group the size of a region would cost a phone a
    // layer of the board's size.
    poolPart(pool: string, role: PoolRole): Attachment<SVGElement> {
        return keep(this.poolNodes, `${pool}|${role}`)
    }

    // A blob of the dust a dropping wall throws up as it grinds into its slot.
    dust(id: number): Attachment<SVGElement> {
        return keep(this.dustNodes, `${id}`)
    }

    // The grit a dropping wall on `line` pushes out round its foot as it grinds into its slot.
    grit(id: number, line: number): Attachment<SVGElement> {
        const kept = keep(this.gritNodes, `${id}`)
        return (node) => {
            this.gritLines.set(node, line)
            const release = kept(node)
            return () => {
                this.gritLines.delete(node)
                release?.()
            }
        }
    }

    // A jet through a notch of a pool, drawn while the pool fills into the group's two paths:
    // its water and its streaks.
    jetPart(pool: string, jet: Jet): Attachment<SVGElement> {
        const kept = keep(this.poolNodes, `${pool}|jet`)
        return (node) => {
            this.jets.set(node, jet)
            const release = kept(node)
            return () => {
                this.jets.delete(node)
                release?.()
            }
        }
    }

    // Marks for the choices, which fade with the move. One that appears while a move plays, or
    // while its choices are hidden, starts hidden too.
    readonly mark: Attachment<SVGElement> = (node) => {
        this.markNodes.add(node)
        if (this.marksHidden) gsap.set(node, { opacity: 0 })
        return () => {
            this.markNodes.delete(node)
        }
    }

    // A change of view lands the move at once: its motion was laid out in the old one.
    interrupt() {
        this.stop('interrupted')
    }

    // A switch of view shows another state at once: the move stops where it is and the rest of
    // its replay is dropped.
    abandon() {
        if (this.stop('abandoned')) this.abandoned = this.session.presentingState
    }

    // A new state replaces the one a toggle's interrupted move left its marks hidden on.
    stateReplaced() {
        if (this.marksWaitFor === undefined && this.marksHiddenOn !== undefined) this.showMarks()
    }

    private stop(landing: Landing): boolean {
        const land = this.landMove
        if (land === undefined) return false
        this.motion?.kill()
        land(landing)
        return true
    }

    private get marksHidden(): boolean {
        return (
            this.landMove !== undefined ||
            this.marksHiddenOn !== undefined ||
            this.marksWaitFor !== undefined
        )
    }

    private showMarks() {
        this.marksHiddenOn = undefined
        this.marksWaitFor = undefined
        for (const node of this.markNodes) gsap.set(node, { clearProps: 'opacity' })
    }

    private poseOf(id: number): StickPose {
        let pose = this.poses.get(id)
        if (pose === undefined) {
            pose = new StickPose(() => this.session.view)
            this.poses.set(id, pose)
        }
        return pose
    }

    private async onGameStateChange(step: Step) {
        try {
            await this.present(step)
        } catch (error) {
            this.stop('ended')
            throw error
        }
    }

    private async present({ kind, from, to, action, animationContext }: Step) {
        this.session.turnAhead = undefined
        this.session.cardFill = CARD.rest
        if (from === undefined || !ANIMATED_KINDS.has(kind)) return
        const presenting = this.session.presentingState
        if (presenting !== undefined && presenting === this.abandoned) return
        this.abandoned = undefined
        const started = performance.now()
        const shown = this.session.gameState
        const quick = action === undefined
        const before = from.board.sticks
        const after = to.board.sticks
        const has = (sticks: readonly Stick[], id: number) => sticks[id]?.id === id
        const appeared = after.filter((stick) => !has(before, stick.id))
        const vanished = before.filter((stick) => !has(after, stick.id))
        const poolsBefore = poolsOf(from)
        const poolsAfter = poolsOf(to)
        const keysBefore = new Set(poolsBefore.map((pool) => pool.key))
        const keysAfter = new Set(poolsAfter.map((pool) => pool.key))
        const poolsIn = poolsAfter.filter((pool) => !keysBefore.has(pool.key))
        const poolsOut = poolsBefore.filter((pool) => !keysAfter.has(pool.key))
        // A pool split from one already full is there at once, and the one it came from goes.
        const wetBefore = floodedBy(poolsBefore)
        const wetAfter = floodedBy(poolsAfter)
        const stays = (pool: DrawnPool, wet: ReturnType<typeof floodedBy>) =>
            pool.triangles.every((triangle) => wet.get(triangle)?.color === pool.color)
        if (appeared.length === 0 && vanished.length === 0 && poolsIn.length === 0) return
        const touched = [...appeared, ...vanished].map((stick) => stick.id)

        this.moving = {
            sticks: [...before, ...appeared],
            pools: [...poolsBefore, ...poolsIn]
        }
        this.dropping = !quick && LOOK_DESIGN === 'walls' ? appeared : []
        await tick()
        const motion = gsap.timeline()
        this.motion = motion
        let landsAt = 0
        if (quick) {
            for (const stick of appeared) this.quickDrop(stick.id, motion)
            for (const stick of vanished) this.quickLift(stick.id, motion)
            landsAt = QUICK
        } else if (isPlaceStick(action)) {
            const filled = new Set(action.metadata?.filledStickIds ?? [])
            const order = this.roundTheBoard(
                action.line,
                appeared.filter((stick) => filled.has(stick.id))
            )
            for (const stick of appeared) {
                const rank = order.indexOf(stick.id)
                const at = rank < 0 ? 0 : FILL.start + FILL.gap * rank
                landsAt = Math.max(landsAt, this.drop(stick.id, at, motion))
            }
        }
        // The water shoots in over the notches once the last stick has landed, spreads across
        // the region, and rises.
        for (const pool of poolsIn) {
            if (stays(pool, wetBefore)) continue
            if (quick) this.fadePool(pool.key, 0, 1, motion)
            else this.flood(pool.key, landsAt, motion)
        }
        for (const pool of poolsOut) {
            if (stays(pool, wetAfter)) this.hidePool(pool.key)
            else this.fadePool(pool.key, 1, 0, motion)
        }
        motion.to([...this.markNodes], { opacity: 0, duration: quick ? QUICK : MARK_FADE }, 0)
        // The cards pass the turn so that their water is full as the move's last motion ends, when
        // the next player may play: CARD.fill long, or the whole move if it is shorter.
        const ends = motion.duration()
        const fill = Math.min(CARD.fill, ends)
        motion.call(
            () => {
                this.session.cardFill = fill
                this.session.turnAhead = to
            },
            [],
            ends - fill
        )
        const waited = (performance.now() - started) / 1000
        animationContext.actionTimeline.add(motion, Math.min(DRAW_WAIT, waited))

        // Run once: when the move ends, or at once when it is stopped.
        const land = (landing: Landing) => {
            if (this.landMove !== land) return
            this.landMove = undefined
            this.motion = undefined
            for (const id of touched) {
                const pose = this.poses.get(id)
                pose?.reset()
                if (pose?.atRest && Object.keys(pose.nodes).length === 0) this.poses.delete(id)
            }
            this.restPools()
            if (landing === 'ended') {
                this.showMarks()
            } else {
                // The fade may have been stopped part way.
                if (landing === 'interrupted') this.marksHiddenOn = shown
                else this.marksWaitFor = land
                for (const node of this.markNodes) gsap.set(node, { opacity: 0 })
            }
            this.moving = undefined
            this.dropping = []
            // A switch of view while the move played has already shown another state, or is
            // about to, which this move's board must not cover.
            if (landing === 'abandoned' || this.session.gameState !== shown) return
            this.landed = { from: shown, to }
        }
        this.landMove = land
        animationContext.afterAnimations(() => {
            if (this.marksWaitFor === land) this.showMarks()
            else land('ended')
        })
    }

    // The sticks filling the edge, clockwise round the board from the line the move placed on.
    private roundTheBoard(start: number, sticks: readonly Stick[]): number[] {
        const angle = (line: number) => {
            const middle = lineMiddle(line)
            return Math.atan2(middle.y, middle.x)
        }
        const from = angle(start)
        const turn = (line: number) => (angle(line) - from + 4 * Math.PI) % (2 * Math.PI)
        return sticks.toSorted((a, b) => turn(a.line) - turn(b.line)).map((stick) => stick.id)
    }

    // A placed stick drops in from above and bounces as it lands; returns when it has settled. A
    // wall instead catches between its hubs and grinds down into its slot.
    private drop(id: number, at: number, motion: Timeline): number {
        const pose = this.poseOf(id)
        const immediateRender = true
        const grinds = LOOK_DESIGN === 'walls'
        const caught = grinds ? WALL.height * GRIND.catch : 0
        motion.fromTo(
            pose,
            { opacity: 0 },
            { opacity: 1, duration: DROP.fall * 0.25, immediateRender },
            at
        )
        motion.fromTo(
            pose,
            { lift: DROP.height },
            { lift: caught, duration: DROP.fall, ease: 'power2.in', immediateRender },
            at
        )
        if (grinds) return this.grind(id, pose, at + DROP.fall, motion)
        DROP.wobble.forEach((height, bounce) => {
            const up = at + DROP.fall + bounce * DROP.settle * 2
            motion.to(pose, { lift: height, duration: DROP.settle, ease: 'power1.out' }, up)
            motion.to(pose, { lift: 0, duration: DROP.settle, ease: 'power1.in' }, up + DROP.settle)
        })
        return at + DROP.fall + DROP.wobble.length * DROP.settle * 2
    }

    // A wall caught between its hubs knocks back, then grinds down into its slot in judders,
    // shaking along its line as it slides, grit puffing out at the hubs; returns when it is in.
    private grind(id: number, pose: StickPose, caughtAt: number, motion: Timeline): number {
        const stick = this.moving?.sticks.find((one) => one.id === id)
        if (stick !== undefined) {
            const view = this.session.view
            const [a, b] = lineEndsOnPlane(stick.line).map((point) => view.project(point))
            const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
            pose.along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
        }
        const caught = WALL.height * GRIND.catch
        const knock = { up: GRIND.knockTime, down: GRIND.knockTime }
        motion.to(
            pose,
            { lift: caught + GRIND.knock, duration: knock.up, ease: 'power1.out' },
            caughtAt
        )
        motion.to(
            pose,
            { lift: caught, duration: knock.down, ease: 'power1.in' },
            caughtAt + knock.up
        )
        const grindAt = caughtAt + knock.up + knock.down + GRIND.pause
        const step = GRIND.seconds / GRIND.steps
        // How far down it has ground, and whether it is sliding, at fraction p of the grind.
        const ground = (p: number) => {
            const beat = Math.min(Math.floor(p * GRIND.steps), GRIND.steps - 1)
            const into = Math.min((p * GRIND.steps - beat) / GRIND.slide, 1)
            const eased = 0.5 - Math.cos(Math.PI * into) / 2
            return { down: (beat + eased) / GRIND.steps, sliding: into < 1 }
        }
        const clock = { p: 0 }
        motion.to(
            clock,
            {
                p: 1,
                duration: GRIND.seconds,
                ease: 'none',
                onUpdate: () => {
                    const { down, sliding } = ground(clock.p)
                    const time = clock.p * GRIND.seconds
                    const shake = sliding
                        ? GRIND.shake * Math.sin(2 * Math.PI * GRIND.rate * time)
                        : 0
                    pose.place(caught * (1 - down), clock.p === 1 ? 0 : shake)
                }
            },
            grindAt
        )
        // Grit pushed out round its foot: a little as it catches, more as it seats. It and the dust
        // are gone GRIND.total after the wall began to fall, cut short if they would outlast it.
        const seatedAt = grindAt + GRIND.seconds - step * (1 - GRIND.slide)
        const gone = caughtAt - DROP.fall + GRIND.total
        const upTo = (start: number, length: number) => Math.min(length, gone - start)
        for (const ring of this.gritNodes.get(`${id}`) ?? []) {
            const line = this.gritLines.get(ring)
            if (line === undefined) continue
            const seats = ring.dataset.beat === 'seat'
            const reach = SPACING * (seats ? GRIND.ring : GRIND.ring * 0.5)
            const strength = seats ? 1 : 0.6
            const view = this.session.view
            const spread = { p: 0 }
            // It spreads fast and slows, and fades evenly as it goes.
            const draw = () => {
                const { p } = spread
                const out = 1 - (1 - p) ** 3
                ring.setAttribute('d', gritRing(line, view, reach * (0.1 + 0.9 * out)))
                ring.setAttribute('stroke-width', `${4 * (1 - out) + 0.5}`)
                ring.style.opacity = `${strength * (1 - p)}`
            }
            const start = seats ? seatedAt : caughtAt
            motion.to(
                spread,
                {
                    p: 1,
                    duration: upTo(start, GRIND.grit),
                    ease: 'none',
                    onStart: draw,
                    onUpdate: draw
                },
                start
            )
        }
        // Dust squeezed out at the hubs as it catches and on each slide, and billowing along its
        // foot as it seats: each blob swells and drifts up off the wall, quickly thick, slowly
        // thinning away.
        const tilt = this.session.view.tilt
        for (const blob of this.dustNodes.get(`${id}`) ?? []) {
            const beat = Number(blob.dataset.beat)
            const start =
                beat === 0 ? caughtAt : beat <= GRIND.steps ? grindAt + (beat - 1) * step : seatedAt
            const x = Number(blob.dataset.x)
            const y = Number(blob.dataset.y)
            const r = Number(blob.dataset.r)
            const lasts = upTo(start, GRIND.dust)
            motion.fromTo(
                blob,
                { attr: { cx: x, cy: y, rx: r * 0.25, ry: r * 0.25 * tilt } },
                {
                    attr: {
                        cx: x + Number(blob.dataset.dx),
                        cy: y + Number(blob.dataset.dy),
                        rx: r,
                        ry: r * (0.5 + 0.5 * tilt)
                    },
                    duration: lasts,
                    ease: 'power3.out',
                    immediateRender: false
                },
                start
            )
            motion.fromTo(
                blob,
                { opacity: 0 },
                {
                    opacity: GRIND.dustStrength,
                    duration: lasts * 0.12,
                    ease: 'power1.out',
                    immediateRender: false
                },
                start
            )
            motion.to(
                blob,
                { opacity: 0, duration: lasts * 0.88, ease: 'power1.in' },
                start + lasts * 0.12
            )
        }
        return grindAt + GRIND.seconds
    }

    // A stick put back by a step forward drops in quickly.
    private quickDrop(id: number, motion: Timeline) {
        const pose = this.poseOf(id)
        const immediateRender = true
        motion.fromTo(
            pose,
            { opacity: 0 },
            { opacity: 1, duration: QUICK * 0.5, immediateRender },
            0
        )
        motion.fromTo(
            pose,
            { lift: DROP.height * 0.6 },
            { lift: 0, duration: QUICK, ease: 'power1.in', immediateRender },
            0
        )
    }

    // A stick taken off by an Undo or a step back rises as it fades.
    private quickLift(id: number, motion: Timeline) {
        const pose = this.poseOf(id)
        motion.to(pose, { lift: DROP.height * 0.6, duration: QUICK, ease: 'power1.out' }, 0)
        motion.to(pose, { opacity: 0, duration: QUICK, ease: 'power2.in' }, 0)
    }

    private nodesOf(pool: string, role: PoolRole): SVGElement[] {
        return [...(this.poolNodes.get(`${pool}|${role}`) ?? [])]
    }

    // A pool filling: jets gush in through its notches, the water spreads from where they land as a
    // growing front that clips it, and once it covers the region the surface rises to its level.
    private flood(pool: string, sealed: number, motion: Timeline) {
        // A slug of water down each gate's feed first, then out through the notches. The
        // dash starts off the pipe's start and runs off past its mouth.
        const feeds = this.nodesOf(pool, 'feed')
        const at = feeds.length > 0 ? sealed + FEED.seconds : sealed
        motion.fromTo(
            feeds,
            {
                opacity: 1,
                attr: { 'stroke-dasharray': `${FEED.slug} 3`, 'stroke-dashoffset': FEED.slug }
            },
            {
                attr: { 'stroke-dashoffset': -1 },
                duration: FEED.seconds * (1 + FEED.slug),
                ease: 'power1.in',
                immediateRender: true
            },
            sealed
        )
        motion.set(feeds, { opacity: 0 }, sealed + FEED.seconds * (1 + FEED.slug))
        const seconds = TRIAL.fill ?? FLOOD.seconds
        const time = (fraction: number) => at + seconds * fraction
        const span = (from: number, to: number) => seconds * (to - from)
        const immediateRender = true
        const rise = this.session.view.height(WATER_LEVEL)
        for (const wrap of this.nodesOf(pool, 'wrap')) {
            const clip = wrap.dataset.clip
            if (clip !== undefined) wrap.setAttribute('clip-path', `url(#${clip})`)
        }
        for (const blob of this.nodesOf(pool, 'blob')) {
            const rx = Number(blob.dataset.rx)
            const ry = Number(blob.dataset.ry)
            const start = Number(blob.dataset.start)
            const length = Number(blob.dataset.span)
            const { from, to } = FLOOD.spread
            motion.fromTo(
                blob,
                { attr: { rx: 0, ry: 0 } },
                {
                    attr: { rx, ry },
                    duration: span(from, to) * length,
                    ease: 'sine.out',
                    immediateRender
                },
                time(from) + span(from, to) * start
            )
        }
        for (const surface of this.nodesOf(pool, 'surface')) {
            const level = { lift: rise }
            const write = () => surface.setAttribute('transform', `translate(0 ${level.lift})`)
            write()
            motion.to(
                level,
                {
                    lift: 0,
                    duration: span(FLOOD.rise.from, FLOOD.rise.to),
                    ease: 'power1.inOut',
                    onUpdate: write
                },
                time(FLOOD.rise.from)
            )
        }
        motion.fromTo(
            this.nodesOf(pool, 'fade'),
            { opacity: 0 },
            {
                opacity: 1,
                duration: span(FLOOD.rise.from, FLOOD.rise.to),
                immediateRender
            },
            time(FLOOD.rise.from)
        )
        const shoot = gsap.parseEase('power2.out')
        const subside = gsap.parseEase('power1.in')
        const lasting = span(FLOOD.jet.from, 1)
        const dropping = span(FLOOD.jet.fadeFrom, 1)
        for (const group of this.nodesOf(pool, 'jet')) {
            const jet = this.jets.get(group)
            const [body, core] = [...group.children].filter((part) => part instanceof SVGElement)
            if (jet === undefined || body === undefined || core === undefined) continue
            // One clock for the jet: it shoots out, surges as it runs, and thins away as the
            // water behind the gate falls to meet the pool.
            const clock = { elapsed: 0 }
            const draw = () => {
                const { elapsed } = clock
                const reach = shoot(Math.min(elapsed / span(FLOOD.jet.from, FLOOD.jet.to), 1))
                const left = 1 - subside(Math.max(elapsed - (lasting - dropping), 0) / dropping)
                const phase = elapsed * JET_FLOW.pulses
                const width = (t: number) =>
                    left *
                    (1 + JET_FLOW.pulse * Math.sin(2 * Math.PI * (t * JET_FLOW.waves - phase)))
                const shape = jetShape(jet, reach, width)
                body.setAttribute('d', shape.body)
                core.setAttribute('d', shape.core)
                core.setAttribute('stroke-dashoffset', `${-elapsed * JET_FLOW.streakSpeed}`)
                const shown = Math.min(left * 1.6, 1)
                body.style.opacity = `${shown}`
                core.style.opacity = `${shown * 0.8}`
            }
            draw()
            motion.to(
                clock,
                { elapsed: lasting, duration: lasting, ease: 'none', onUpdate: draw },
                time(FLOOD.jet.from)
            )
        }
        // Rings splash out where each jet lands, from when it lands until it thins away.
        const landed = time(FLOOD.jet.to) - span(0, 0.04)
        const splashing = time(FLOOD.jet.fadeFrom) - landed
        const size = SPACING * SPLASH.size
        const tilt = this.session.view.tilt
        for (const ring of this.nodesOf(pool, 'splash')) {
            const delay = Number(ring.dataset.delay) * SPLASH.period
            const repeat = Math.max(Math.floor((splashing - delay) / SPLASH.period) - 1, 0)
            motion.fromTo(
                ring,
                { attr: { rx: 0.5, ry: 0.5 * tilt }, opacity: 0.9 },
                {
                    attr: { rx: size, ry: size * tilt },
                    opacity: 0,
                    duration: SPLASH.period,
                    ease: 'power1.out',
                    repeat,
                    immediateRender: false
                },
                landed + delay
            )
        }
    }

    // A pool coming or going by an Undo or a step through history.
    private fadePool(pool: string, start: number, end: number, motion: Timeline) {
        const nodes = (['surface', 'under', 'fade'] as const).flatMap((role) =>
            this.nodesOf(pool, role)
        )
        motion.fromTo(
            nodes,
            { opacity: start },
            { opacity: end, duration: QUICK, immediateRender: true },
            0
        )
    }

    // A pool replaced at once by the pools split from it.
    private hidePool(pool: string) {
        for (const role of ['surface', 'under', 'fade'] as const)
            gsap.set(this.nodesOf(pool, role), { opacity: 0 })
    }

    // Every pool as it rests: unclipped, at its level, its jets gone.
    private restPools() {
        for (const [key, nodes] of this.poolNodes) {
            const role = key.slice(key.lastIndexOf('|') + 1)
            for (const node of nodes) {
                if (role === 'feed') {
                    node.removeAttribute('stroke-dasharray')
                    node.removeAttribute('stroke-dashoffset')
                    node.style.removeProperty('opacity')
                }
                if (role === 'wrap') node.removeAttribute('clip-path')
                else if (role === 'surface') node.removeAttribute('transform')
                else if (role === 'jet')
                    for (const part of node.children) {
                        part.removeAttribute('d')
                        part.removeAttribute('stroke-dashoffset')
                        if (part instanceof SVGElement) part.style.removeProperty('opacity')
                    }
                gsap.set(node, { clearProps: 'opacity,strokeDasharray,strokeDashoffset' })
            }
        }
    }
}

// An attachment that keeps a node in `nodes` under `key` while it is drawn.
function keep(nodes: Map<string, Set<SVGElement>>, key: string): Attachment<SVGElement> {
    return (node) => {
        let kept = nodes.get(key)
        if (kept === undefined) {
            kept = new Set()
            nodes.set(key, kept)
        }
        const set = kept
        set.add(node)
        return () => {
            set.delete(node)
            if (set.size === 0 && nodes.get(key) === set) nodes.delete(key)
        }
    }
}
