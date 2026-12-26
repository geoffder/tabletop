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
import { planMiddle } from '$lib/board/streets.js'
import { endsGame, finalTally } from './finalTally.js'
import {
    towerValues,
    valueChanges,
    type TowerValue,
    type ValueChange
} from '$lib/model/cityValues.js'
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
// The streets a build locks are paved as it lands, laid outward from it at PAVE_SPEED lots a
// second, taking between PAVE_LEAST and PAVE_MOST, fading in over the first PAVE_FADE.
const PAVE_SPEED = 9
const PAVE_LEAST = 0.22
const PAVE_MOST = 0.6
const PAVE_FADE = 0.12
// As a build lands, each badge whose value it changes pops to the new value, and the change rises
// off it: shown over RISE_SHOW, rising RISE_HEIGHT over RISE_TIME, gone over the last RISE_FADE.
// A new tower's badge pops in.
const POP = { scale: 1.35, up: 0.08, down: 0.16 }
const RISE_SHOW = 0.08
const RISE_TIME = 0.6
const RISE_HEIGHT = 14
const RISE_FADE = 0.3

// When a step's piece lands: a structure's fall, or a cap's when only a cap was set.
export function landingOf(from: HydratedAlienCityGameState, to: HydratedAlienCityGameState) {
    const built = to.board.buildings.length > from.board.buildings.length
    return built ? DROP.time : CAP_DROP.time
}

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
    // The towers' values as the board shows them, which change as the build lands.
    values: ReadonlyMap<StructureId, TowerValue> = $derived.by(() => this.session.values)
    // The changes rising off the badges.
    rising: readonly ValueChange[] = $state([])

    private readonly structureNodes = new Map<StructureId, PieceNodes>()
    private readonly capNodes = new Map<StructureId, PieceNodes>()
    private readonly markNodes = new Set<SVGElement>()
    private readonly badgeNodes = new Map<StructureId, SVGGElement>()
    private readonly riserNodes = new Map<StructureId, SVGGElement>()
    private pavingNode: SVGGElement | undefined
    private reachNode: SVGCircleElement | undefined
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

    // A tower's value badge, drawn about its middle.
    badge(towerId: StructureId): Attachment<SVGGElement> {
        return this.keyed(this.badgeNodes, towerId)
    }

    // A change rising off a tower's badge.
    riser(towerId: StructureId): Attachment<SVGGElement> {
        return this.keyed(this.riserNodes, towerId)
    }

    private keyed(nodes: Map<StructureId, SVGGElement>, id: StructureId): Attachment<SVGGElement> {
        return (node) => {
            nodes.set(id, node)
            return () => {
                if (nodes.get(id) === node) nodes.delete(id)
            }
        }
    }

    // The edge of the fresh paving as it is laid.
    pavingReach: Attachment<SVGCircleElement> = (node) => {
        this.reachNode = node
        return () => {
            if (this.reachNode === node) this.reachNode = undefined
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
        this.values = towerValues(state.board)
        this.rising = []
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
        // A build's values change as it lands; until then the badges show the city before it,
        // with a new tower's badge waiting hidden.
        const before = towerValues(from.board)
        const after = towerValues(to.board)
        const changes = quick ? [] : valueChanges(before, after)
        if (changes.length > 0) {
            const waiting = new Map(before)
            for (const change of changes) {
                const value = after.get(change.towerId)
                if (change.before === undefined && value !== undefined) {
                    waiting.set(change.towerId, value)
                }
            }
            this.values = waiting
            this.rising = changes.filter((change) => change.before !== undefined)
        }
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
            this.rising = []
            // A switch of view while the move played has already shown another state, which
            // this move's board must not cover.
            if (this.session.gameState !== shown) return
            this.rest(to)
        }
        // Before any motion is added, so a step that fails partway is put back at rest too.
        this.landMove = land

        this.clearMarks(timeline, touched)
        this.pave(built, timeline, touched)
        if (changes.length > 0) {
            this.tally(
                changes,
                after,
                built.length > 0 ? DROP.time : CAP_DROP.time,
                timeline,
                touched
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
        if (!quick && endsGame(from, to)) this.count(to, animationContext, touched)
        animationContext.afterAnimations(land)
    }

    // The finished city counted, its badges popping in the order its scoresheets are added up.
    private count(
        to: HydratedAlienCityGameState,
        animationContext: AnimationContext,
        touched: Set<SVGElement>
    ) {
        const timeline = animationContext.finalTimeline
        for (const entry of finalTally(to)) {
            const badge = this.badgeNodes.get(entry.towerId)
            if (badge === undefined) continue
            const pose = poseOf(badge)
            touched.add(badge)
            this.tweened.add(pose)
            timeline.to(pose, { scale: POP.scale, duration: POP.up, ease: 'power2.out' }, entry.at)
            timeline.to(
                pose,
                { scale: 1, duration: POP.down, ease: 'power2.in' },
                entry.at + POP.up
            )
        }
    }

    private pave(built: readonly Building[], timeline: Timeline, touched: Set<SVGElement>) {
        const paving = this.pavingNode
        const reach = this.reachNode
        if (paving === undefined || reach === undefined || this.fresh.size === 0) return
        const centre = planMiddle(built[0].lot)
        // To the far side of the farthest lot paved.
        let farthest = 0
        for (const lot of this.fresh) {
            const at = planMiddle(lot)
            farthest = Math.max(farthest, Math.hypot(at.x - centre.x, at.y - centre.y))
        }
        const radius = farthest + CELL * 0.75
        const duration = Math.min(PAVE_MOST, Math.max(PAVE_LEAST, radius / CELL / PAVE_SPEED))
        touched.add(paving)
        this.tweened.add(paving)
        this.tweened.add(reach)
        gsap.set(reach, { attr: { cx: centre.x, cy: centre.y } })
        timeline.fromTo(
            reach,
            { attr: { r: 0 } },
            { attr: { r: radius }, duration, ease: 'power1.out', immediateRender: true },
            DROP.time
        )
        timeline.fromTo(
            paving,
            { opacity: 0 },
            { opacity: 1, duration: PAVE_FADE, ease: 'none', immediateRender: true },
            DROP.time
        )
    }

    private tally(
        changes: readonly ValueChange[],
        after: ReadonlyMap<StructureId, TowerValue>,
        landing: number,
        timeline: Timeline,
        touched: Set<SVGElement>
    ) {
        timeline.call(
            () => {
                this.values = after
            },
            [],
            landing
        )
        for (const change of changes) {
            const badge = this.badgeNodes.get(change.towerId)
            if (badge !== undefined) {
                const pose = poseOf(badge)
                touched.add(badge)
                this.tweened.add(pose)
                if (change.before === undefined) {
                    timeline.fromTo(
                        pose,
                        { scale: 0 },
                        {
                            scale: 1,
                            duration: POP.down * 1.5,
                            ease: 'back.out(2.2)',
                            immediateRender: true
                        },
                        landing
                    )
                } else {
                    timeline.to(
                        pose,
                        { scale: POP.scale, duration: POP.up, ease: 'power2.out' },
                        landing
                    )
                    timeline.to(
                        pose,
                        { scale: 1, duration: POP.down, ease: 'power2.in' },
                        landing + POP.up
                    )
                }
            }
            const riser = this.riserNodes.get(change.towerId)
            if (riser === undefined) continue
            const rise = poseOf(riser)
            touched.add(riser)
            this.tweened.add(rise)
            this.tweened.add(riser)
            timeline.fromTo(
                riser,
                { opacity: 0 },
                { opacity: 1, duration: RISE_SHOW, ease: 'none', immediateRender: true },
                landing
            )
            timeline.fromTo(
                rise,
                { y: 0 },
                { y: -RISE_HEIGHT, duration: RISE_TIME, ease: 'power1.out', immediateRender: true },
                landing
            )
            timeline.to(
                riser,
                { opacity: 0, duration: RISE_FADE, ease: 'power1.in' },
                landing + RISE_TIME - RISE_FADE
            )
        }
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
