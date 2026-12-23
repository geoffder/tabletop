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
import { DROP, FLOOD, QUICK } from './motion.js'
import { lineMiddle } from '$lib/board/geometry.js'
import { floodedBy, poolsOf, type DrawnPool } from '$lib/board/water.js'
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

export type PoolRole = 'wrap' | 'surface' | 'under' | 'fade' | 'jet' | 'blob'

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

    // The sticks drawn, in the order they were placed.
    sticks: Stick[] = $derived(this.moving?.sticks ?? this.shownBoard.board.sticks)
    // The sealed regions, each a pool of its owner's colour.
    pools: DrawnPool[] = $derived(this.moving?.pools ?? poolsOf(this.shownBoard))

    private readonly poses = new Map<number, StickPose>()
    private readonly poolNodes = new Map<string, Set<SVGElement>>()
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
    // in as it rises ('fade'), the jets over its notches ('jet'), and the growing front that
    // clips it ('blob'). Each faded on its own: a group the size of a region would cost a phone a
    // layer of the board's size.
    poolPart(pool: string, role: PoolRole): Attachment<SVGElement> {
        return keep(this.poolNodes, `${pool}|${role}`)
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

    // A placed stick drops in from above and bounces as it lands; returns when it has settled.
    private drop(id: number, at: number, motion: Timeline): number {
        const pose = this.poseOf(id)
        const immediateRender = true
        motion.fromTo(
            pose,
            { opacity: 0 },
            { opacity: 1, duration: DROP.fall * 0.25, immediateRender },
            at
        )
        motion.fromTo(
            pose,
            { lift: DROP.height },
            { lift: 0, duration: DROP.fall, ease: 'power2.in', immediateRender },
            at
        )
        DROP.wobble.forEach((height, bounce) => {
            const up = at + DROP.fall + bounce * DROP.settle * 2
            motion.to(pose, { lift: height, duration: DROP.settle, ease: 'power1.out' }, up)
            motion.to(pose, { lift: 0, duration: DROP.settle, ease: 'power1.in' }, up + DROP.settle)
        })
        return at + DROP.fall + DROP.wobble.length * DROP.settle * 2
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

    // A pool filling: jets arc in over its notches, the water spreads from where they land as a
    // growing front that clips it, and once it covers the region the surface rises to its level.
    private flood(pool: string, at: number, motion: Timeline) {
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
        for (const jet of this.nodesOf(pool, 'jet')) {
            const length = jet instanceof SVGGeometryElement ? jet.getTotalLength() : 0
            // Its dash a gap longer than the jet and pulled back past the round end of its cap,
            // so none of it shows before it shoots.
            const hidden = length + 8
            gsap.set(jet, {
                strokeDasharray: `${length} ${length * 2 + 16}`,
                strokeDashoffset: hidden,
                opacity: 1
            })
            motion.to(
                jet,
                {
                    strokeDashoffset: 0,
                    duration: span(FLOOD.jet.from, FLOOD.jet.to),
                    ease: 'power1.out'
                },
                time(FLOOD.jet.from)
            )
            motion.to(
                jet,
                { opacity: 0, duration: span(FLOOD.jet.fadeFrom, 1) },
                time(FLOOD.jet.fadeFrom)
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
                if (role === 'wrap') node.removeAttribute('clip-path')
                else if (role === 'surface') node.removeAttribute('transform')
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
