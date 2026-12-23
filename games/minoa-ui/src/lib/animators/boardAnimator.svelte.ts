import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import {
    isPlaceStick,
    type HydratedMinoaGameState,
    type Stick,
    type StickColor
} from '@tabletop/minoa'
import type { MinoaGameSession, MoveInterrupter } from '$lib/model/session.svelte.js'
import { StickPose, type StickPart } from './stickPose.js'
import { DROP, QUICK, TINT } from './motion.js'
import { lineMiddle } from '$lib/board/geometry.js'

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

// A region's tint as the board draws it, keyed by its owner and triangles.
export type DrawnTint = { key: string; color: StickColor; triangles: number[] }

export class BoardAnimator implements MoveInterrupter {
    // While a move plays, the sticks it draws: those it starts from and those it adds.
    private moving: { sticks: Stick[]; tints: DrawnTint[] } | undefined = $state.raw()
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
    // The regions tinted in their owner's colour.
    tints: DrawnTint[] = $derived(this.moving?.tints ?? tintsOf(this.shownBoard))

    private readonly poses = new Map<number, StickPose>()
    private readonly tintNodes = new Map<string, SVGElement>()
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

    // A region's tint, faded in or out by its fill alone: a group the size of a region would
    // cost a phone a layer of the board's size.
    tint(key: string): Attachment<SVGElement> {
        return (node) => {
            this.tintNodes.set(key, node)
            return () => {
                if (this.tintNodes.get(key) === node) this.tintNodes.delete(key)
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
        const tintsBefore = tintsOf(from)
        const tintsAfter = tintsOf(to)
        const keysBefore = new Set(tintsBefore.map((tint) => tint.key))
        const keysAfter = new Set(tintsAfter.map((tint) => tint.key))
        const tintsIn = tintsAfter.filter((tint) => !keysBefore.has(tint.key))
        const tintsOut = tintsBefore.filter((tint) => !keysAfter.has(tint.key))
        if (appeared.length === 0 && vanished.length === 0 && tintsIn.length === 0) return
        const touched = [...appeared, ...vanished].map((stick) => stick.id)

        this.moving = {
            sticks: [...before, ...appeared],
            tints: [...tintsBefore, ...tintsIn]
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
        const tintAt = quick ? 0 : landsAt
        const tintFor = quick ? QUICK : TINT.fade
        for (const tint of tintsIn)
            this.fadeTint(tint.key, 0, TINT.opacity, tintAt, tintFor, motion)
        for (const tint of tintsOut) this.fadeTint(tint.key, TINT.opacity, 0, 0, tintFor, motion)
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
            for (const node of this.tintNodes.values())
                gsap.set(node, { clearProps: 'fillOpacity' })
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

    private fadeTint(
        key: string,
        start: number,
        end: number,
        at: number,
        duration: number,
        motion: Timeline
    ) {
        const node = this.tintNodes.get(key)
        if (node === undefined) throw Error(`The tint of ${key} is drawn before it fades`)
        motion.fromTo(
            node,
            { fillOpacity: start },
            { fillOpacity: end, duration, immediateRender: true },
            at
        )
    }
}

export function tintsOf(state: HydratedMinoaGameState): DrawnTint[] {
    return state.board.regions().flatMap((region) =>
        region.owner === undefined
            ? []
            : [
                  {
                      key: `${region.owner}:${region.triangles.join(',')}`,
                      color: region.owner,
                      triangles: region.triangles
                  }
              ]
    )
}
