import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import {
    LOT_COUNT,
    type Building,
    type Cap,
    type HydratedAlienCityGameState,
    type Lot,
    type StructureId
} from '@tabletop/alien-city'
import type { AlienCityGameSession, MoveInterrupter } from '$lib/model/session.svelte.js'
import { CELL } from '$lib/board/view.js'
import { poseOf, REST, setPose } from './svgPose.js'

// A page load, a sync with the server or a switch of view shows the board as it is, unmoved.
const ANIMATED_KINDS: ReadonlySet<TransitionKind> = new Set<TransitionKind>([
    'own-action',
    'other-action',
    'undo',
    'history',
    'exploration'
])

// A structure is set down from above, gathering speed, opaque within the first quarter of its
// fall, and settles with a small bounce; its shadow waits on the lot, faint and small, and
// darkens as it lands. A cap comes down onto its tower the same way, from less high. Heights in
// board units, times in seconds.
const DROP = { height: 1.1 * CELL, time: 0.26, bounce: 4, settle: 0.14 }
const CAP_DROP = { height: 0.8 * CELL, time: 0.22, bounce: 2.5, settle: 0.12 }
// A step without an action ends within QUICK: a structure taken back rises as it fades.
const QUICK = 0.18
const LIFT = 0.75 * CELL
// The streets a build locks are paved as it lands.
const PAVE = 0.3

type Timeline = gsap.core.Timeline
type Step = TransitionStep<HydratedAlienCityGameState, AnimationContext>
type PieceNodes = { body?: SVGGElement; shadow?: SVGGElement }

export class BoardAnimator implements MoveInterrupter {
    // What the board draws. A replay plays several actions before the visible state catches up,
    // so each animated action leaves the board as it ended until that state lands.
    buildings: readonly Building[] = $derived.by(() => this.session.gameState.board.buildings)
    caps: readonly Cap[] = $derived.by(() => this.session.gameState.board.caps)
    // The locked streets whose paving fades in as the move lands, drawn apart from the rest.
    fresh: ReadonlySet<Lot> = $state(new Set())

    private readonly structureNodes = new Map<StructureId, PieceNodes>()
    private readonly capNodes = new Map<StructureId, PieceNodes>()
    private readonly markNodes = new Set<SVGElement>()
    private pavingNode: SVGGElement | undefined
    private readonly listener = (step: Step) => this.onGameStateChange(step)
    private readonly tweened = new Set<object>()
    private landMove: (() => void) | undefined
    private timeline: Timeline | undefined
    // The state of a presentation a switch of view left behind.
    private abandoned: object | undefined
    private piecesDrawn = false

    constructor(private readonly session: AlienCityGameSession) {}

    readonly attach: Attachment = () => {
        this.session.addGameStateChangeListener(this.listener)
        this.session.moveInterrupter = this
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            if (this.session.moveInterrupter === this) this.session.moveInterrupter = undefined
            this.stop()
        }
    }

    interrupt() {
        this.stop()
    }

    abandon() {
        if (this.stop()) this.abandoned = this.session.presenting
    }

    private stop(): boolean {
        const land = this.landMove
        if (land === undefined) return false
        this.timeline?.kill()
        gsap.killTweensOf([...this.tweened])
        land()
        return true
    }

    // A structure's body, which falls and rises, and its shadow, which stays on the lot.
    structure(id: StructureId, part: 'body' | 'shadow'): Attachment<SVGGElement> {
        return this.register(this.structureNodes, id, part)
    }

    // The cap on a tower, by the tower's id.
    cap(towerId: StructureId, part: 'body' | 'shadow'): Attachment<SVGGElement> {
        return this.register(this.capNodes, towerId, part)
    }

    // The board holds its pieces back until its pictures have decoded: a step that arrives
    // before then has nothing to move, and its state shows at once.
    readonly drawn: Attachment = () => {
        this.piecesDrawn = true
        return () => {
            this.piecesDrawn = false
        }
    }

    // A choice mark, which goes as the move it led to plays.
    mark: Attachment<SVGElement> = (node) => {
        this.markNodes.add(node)
        return () => {
            this.markNodes.delete(node)
        }
    }

    // The fresh paving, which fades in once the structure that locked it has landed.
    paving: Attachment<SVGGElement> = (node) => {
        this.pavingNode = node
        return () => {
            if (this.pavingNode === node) this.pavingNode = undefined
        }
    }

    private register(
        nodes: Map<StructureId, PieceNodes>,
        id: StructureId,
        part: 'body' | 'shadow'
    ): Attachment<SVGGElement> {
        return (node) => {
            const own = nodes.get(id) ?? {}
            own[part] = node
            nodes.set(id, own)
            return () => {
                const current = nodes.get(id)
                if (current?.[part] !== node) return
                delete current[part]
                if (current.body === undefined && current.shadow === undefined) nodes.delete(id)
            }
        }
    }

    private async onGameStateChange(step: Step) {
        try {
            await this.present(step)
        } catch (error) {
            // Whatever part of the step's motion was built goes with it.
            this.stop()
            this.rest(this.session.gameState)
            throw error
        }
    }

    private rest(state: HydratedAlienCityGameState) {
        this.buildings = state.board.buildings
        this.caps = state.board.caps
        this.fresh = new Set()
    }

    private async present({ kind, to, from, action, animationContext }: Step) {
        // A player who asks for reduced motion sees each state at rest, as on a page load.
        if (
            from === undefined ||
            !ANIMATED_KINDS.has(kind) ||
            prefersReducedMotion.current ||
            !this.piecesDrawn
        ) {
            return
        }
        const presenting = this.session.presenting
        if (presenting !== undefined && presenting === this.abandoned) return
        this.abandoned = undefined
        const shown = this.session.gameState

        const had = new Set(from.board.buildings.map((building) => building.id))
        const has = new Set(to.board.buildings.map((building) => building.id))
        const built = to.board.buildings.filter((building) => !had.has(building.id))
        const razed = from.board.buildings.filter((building) => !has.has(building.id))
        const capped = new Set(from.board.caps.map((cap) => cap.towerId))
        const stillCapped = new Set(to.board.caps.map((cap) => cap.towerId))
        const newCaps = to.board.caps.filter((cap) => !capped.has(cap.towerId))
        const liftedCaps = from.board.caps.filter((cap) => !stillCapped.has(cap.towerId))
        if (
            built.length === 0 &&
            razed.length === 0 &&
            newCaps.length === 0 &&
            liftedCaps.length === 0
        ) {
            return
        }

        // Every structure and cap either board holds: those arriving hidden until they fall.
        this.buildings = [...from.board.buildings, ...built]
        this.caps = [...from.board.caps, ...newCaps]
        const quick = action === undefined
        this.fresh =
            quick || built.length === 0
                ? new Set()
                : new Set(
                      Array.from({ length: LOT_COUNT }, (_, lot) => lot).filter(
                          (lot) => to.board.isLockedStreet(lot) && !from.board.isLockedStreet(lot)
                      )
                  )
        await tick()
        const timeline = gsap.timeline()
        animationContext.actionTimeline.add(timeline, 0)
        this.timeline = timeline
        const touched = new Set<SVGElement>()
        const land = () => {
            if (this.landMove === land) this.landMove = undefined
            if (this.timeline === timeline) this.timeline = undefined
            this.tweened.clear()
            for (const node of touched) {
                setPose(node, REST)
                gsap.set(node, { clearProps: 'opacity' })
            }
            this.fresh = new Set()
            // A switch of view while the move played has already shown another state, which
            // this move's board must not cover.
            if (this.session.gameState !== shown) return
            this.rest(to)
        }
        // Before any motion is added, so a step that fails partway is put back at rest too.
        this.landMove = land

        this.clearMarks(timeline, touched)
        const paving = this.pavingNode
        if (paving !== undefined && this.fresh.size > 0) {
            touched.add(paving)
            this.tweened.add(paving)
            timeline.fromTo(
                paving,
                { opacity: 0 },
                { opacity: 1, duration: PAVE, ease: 'power1.out', immediateRender: true },
                DROP.time
            )
        }
        for (const building of built) {
            this.drop(
                this.nodesOf(this.structureNodes, building.id),
                DROP,
                quick,
                timeline,
                touched
            )
        }
        for (const cap of newCaps) {
            this.drop(this.nodesOf(this.capNodes, cap.towerId), CAP_DROP, quick, timeline, touched)
        }
        for (const building of razed) {
            this.lift(this.nodesOf(this.structureNodes, building.id), timeline, touched)
        }
        for (const cap of liftedCaps) {
            this.lift(this.nodesOf(this.capNodes, cap.towerId), timeline, touched)
        }
        animationContext.afterAnimations(land)
    }

    private nodesOf(nodes: Map<StructureId, PieceNodes>, id: StructureId): PieceNodes {
        const own = nodes.get(id)
        if (own?.body === undefined) throw Error(`Piece ${id} is drawn before it moves`)
        return own
    }

    // The marks go as the move plays. A mark spans every lot it marks, so it is hidden outright:
    // a fade would repaint a layer as large as the board each frame.
    private clearMarks(timeline: Timeline, touched: Set<SVGElement>) {
        for (const node of this.markNodes) {
            touched.add(node)
            this.tweened.add(node)
            timeline.set(node, { opacity: 0 }, 0)
        }
    }

    private drop(
        { body, shadow }: PieceNodes,
        style: typeof DROP,
        quick: boolean,
        timeline: Timeline,
        touched: Set<SVGElement>
    ) {
        if (body === undefined) return
        const fall = quick ? QUICK * 0.75 : style.time
        const height = quick ? style.height * 0.6 : style.height
        const pose = poseOf(body)
        touched.add(body)
        this.tweened.add(pose)
        this.tweened.add(body)
        timeline.fromTo(
            pose,
            { y: -height },
            { y: 0, duration: fall, ease: 'power2.in', immediateRender: true },
            0
        )
        timeline.fromTo(
            body,
            { opacity: 0 },
            { opacity: 1, duration: fall / 4, ease: 'none', immediateRender: true },
            0
        )
        if (!quick) {
            timeline.to(
                pose,
                { y: -style.bounce, duration: style.settle / 2, ease: 'sine.out' },
                fall
            )
            timeline.to(
                pose,
                { y: 0, duration: style.settle / 2, ease: 'sine.in' },
                fall + style.settle / 2
            )
        }
        if (shadow !== undefined) {
            const shade = poseOf(shadow)
            touched.add(shadow)
            this.tweened.add(shade)
            this.tweened.add(shadow)
            timeline.fromTo(
                shadow,
                { opacity: 0 },
                { opacity: 1, duration: fall, ease: 'power2.in', immediateRender: true },
                0
            )
            timeline.fromTo(
                shade,
                { scale: 0.7 },
                { scale: 1, duration: fall, ease: 'power2.in', immediateRender: true },
                0
            )
        }
    }

    // Taken back: it rises, seen going up before it fades, its shadow shrinking under it.
    private lift({ body, shadow }: PieceNodes, timeline: Timeline, touched: Set<SVGElement>) {
        if (body === undefined) return
        const pose = poseOf(body)
        touched.add(body)
        this.tweened.add(pose)
        this.tweened.add(body)
        timeline.to(pose, { y: -LIFT, duration: QUICK, ease: 'power1.out' }, 0)
        timeline.to(body, { opacity: 0, duration: QUICK, ease: 'power2.in' }, 0)
        if (shadow !== undefined) {
            touched.add(shadow)
            this.tweened.add(shadow)
            timeline.to(shadow, { opacity: 0, duration: QUICK, ease: 'power1.in' }, 0)
        }
    }
}
