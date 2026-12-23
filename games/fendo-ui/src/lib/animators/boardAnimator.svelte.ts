import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import type { Fence, HydratedFendoGameState, Pawn, PawnId, Square } from '@tabletop/fendo'
import type { Point } from '@tabletop/common'
import type { FendoGameSession, MoveInterrupter } from '$lib/model/session.svelte.js'
import { boardView, CELL, type BoardView } from '$lib/board/view.js'
import { poseOf, REST, setPose } from './svgPose.js'

// A page load, a sync with the server or a switch of view shows the board as it is, unmoved.
const ANIMATED_KINDS: ReadonlySet<TransitionKind> = new Set<TransitionKind>([
    'own-action',
    'other-action',
    'undo',
    'history',
    'exploration'
])

// A pawn slides along the board, turning its corner, at a pace that starts and ends gently.
// Times in seconds.
const SLIDE = { base: 0.16, perSquare: 0.045, most: 0.5 }
// A stick drops into its groove from above and settles with a small bounce; heights in squares.
const STICK_DROP = { height: 0.7, fall: 0.22, bounce: 3, settle: 0.12 }
// A new pawn drops onto its square, gathering speed, and bounces a little.
const PAWN_DROP = { height: 0.9, fall: 0.26, bounce: 4, settle: 0.14 }
// A step without an action ends within QUICK: pieces put back slide, or rise as they fade.
const QUICK = 0.18
const LIFT = 0.5

type Timeline = gsap.core.Timeline
type Step = TransitionStep<HydratedFendoGameState, AnimationContext>

// A fence is the same only in the same groove: an exploration can build another with its id
// elsewhere.
export function fenceKey(fence: Fence): string {
    return `${fence.id}@${fence.edge}`
}

type Parts = { piece?: SVGGElement; body?: SVGGElement; shadow?: SVGGElement }

export class BoardAnimator implements MoveInterrupter {
    // What the board draws. A replay plays several actions before the visible state catches up,
    // so each animated action leaves the board as it ended until that state lands.
    pawns: Pawn[] = $derived.by(() => this.session.gameState.board.pawns)
    fences: Fence[] = $derived.by(() => this.session.gameState.board.fences)
    // Pawns on the move, drawn above every other piece until they stop.
    moving: ReadonlySet<PawnId> = $derived.by(() => {
        void this.session.gameState
        return new Set<PawnId>()
    })

    private readonly pawnNodes = new Map<PawnId, Parts>()
    private readonly fenceNodes = new Map<string, Parts>()
    private readonly markNodes = new Set<SVGElement>()
    private readonly listener = (step: Step) => this.onGameStateChange(step)
    private readonly tweened = new Set<object>()
    private landMove: (() => void) | undefined
    private timeline: Timeline | undefined
    // The state of a presentation a switch of view left behind.
    private abandoned: object | undefined
    private piecesDrawn = false

    constructor(private readonly session: FendoGameSession) {}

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

    // A pawn's whole piece, moved along the board, and within it its body, which rises, and its
    // shadow, which stays on the tiles.
    pawn(id: PawnId, part: keyof Parts): Attachment<SVGGElement> {
        return this.register(this.pawnNodes, id, part)
    }

    // A fence by its key, id and groove (`fenceKey`).
    fence(key: string, part: 'body' | 'shadow'): Attachment<SVGGElement> {
        return this.register(this.fenceNodes, key, part)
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

    private register<K>(nodes: Map<K, Parts>, key: K, part: keyof Parts): Attachment<SVGGElement> {
        return (node) => {
            const own = nodes.get(key) ?? {}
            own[part] = node
            nodes.set(key, own)
            return () => {
                const current = nodes.get(key)
                if (current?.[part] !== node) return
                delete current[part]
                if (Object.values(current).every((value) => value === undefined)) nodes.delete(key)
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

    private rest(state: HydratedFendoGameState) {
        this.pawns = state.board.pawns
        this.fences = state.board.fences
        this.moving = new Set()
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
        const view = boardView(from.board.size, this.session.flatBoard, this.session.quarterTurns)
        const quick = action === undefined

        const before = new Map(from.board.pawns.map((pawn) => [pawn.id, pawn.square]))
        const after = new Set(to.board.pawns.map((pawn) => pawn.id))
        const moved = to.board.pawns.filter((pawn) => {
            const square = before.get(pawn.id)
            return square !== undefined && square !== pawn.square
        })
        const placed = to.board.pawns.filter((pawn) => !before.has(pawn.id))
        const lifted = from.board.pawns.filter((pawn) => !after.has(pawn.id))
        const had = new Set(from.board.fences.map(fenceKey))
        const has = new Set(to.board.fences.map(fenceKey))
        const built = to.board.fences.filter((fence) => !had.has(fenceKey(fence)))
        const pulled = from.board.fences.filter((fence) => !has.has(fenceKey(fence)))
        if (moved.length + placed.length + lifted.length + built.length + pulled.length === 0) {
            return
        }

        // The pawns where they start, those placed already in, and every fence either board
        // holds: what arrives is hidden until it drops.
        this.pawns = [...from.board.pawns, ...placed]
        this.fences = [...from.board.fences, ...built]
        this.moving = new Set(moved.map((pawn) => pawn.id))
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
            // A switch of view while the move played has already shown another state, which
            // this move's board must not cover.
            if (this.session.gameState !== shown) {
                this.moving = new Set()
                return
            }
            this.rest(to)
        }
        // Before any motion is added, so a step that fails partway is put back at rest too.
        this.landMove = land

        this.clearMarks(timeline, touched)
        for (const pawn of moved) {
            const start = before.get(pawn.id)
            if (start === undefined) throw Error(`Pawn ${pawn.id} stands somewhere before`)
            this.slide(
                pawn.id,
                this.route(from, start, pawn.square, view),
                quick,
                timeline,
                touched
            )
        }
        for (const pawn of placed) this.dropPawn(pawn.id, view, quick, timeline, touched)
        for (const pawn of lifted) this.liftPawn(pawn.id, view, timeline, touched)
        for (const fence of built) this.dropStick(fenceKey(fence), view, quick, timeline, touched)
        for (const fence of pulled) this.liftStick(fenceKey(fence), view, timeline, touched)

        animationContext.afterAnimations(land)
    }

    // The marks go as the move sets off. Each mark spans every square of its kind, so it is
    // hidden outright: a fade would repaint a layer as large as the board each frame.
    private clearMarks(timeline: Timeline, touched: Set<SVGElement>) {
        for (const node of this.markNodes) {
            touched.add(node)
            this.tweened.add(node)
            timeline.set(node, { opacity: 0 }, 0)
        }
    }

    // The way a pawn goes from one square to the other as offsets on screen from where it starts:
    // the path it moved along on the board it moved on, turning at most once. Undo and history
    // read the same route back from the board they start on; a jump over several actions, whose
    // board may no longer leave the way open, goes straight.
    private route(
        board: HydratedFendoGameState,
        start: Square,
        end: Square,
        view: BoardView
    ): Point[] {
        const path = board.board.pathTo(start, end) ?? [end]
        const origin = view.centre(start)
        const corners = path.filter((square, index) => {
            if (index === path.length - 1) return true
            const previous = index === 0 ? start : path[index - 1]
            const next = path[index + 1]
            const g = view.geometry
            const sameColumn = g.column(previous) === g.column(next)
            const sameRow = g.row(previous) === g.row(next)
            return !sameColumn && !sameRow
        })
        return [
            { x: 0, y: 0 },
            ...corners.map((square) => {
                const at = view.centre(square)
                return { x: at.x - origin.x, y: at.y - origin.y }
            })
        ]
    }

    private partsOf<K>(nodes: Map<K, Parts>, id: K, touched: Set<SVGElement>) {
        const parts = nodes.get(id)
        if (parts === undefined) throw Error(`Piece ${String(id)} is drawn before it moves`)
        for (const node of Object.values(parts)) {
            if (node === undefined) continue
            touched.add(node)
            this.tweened.add(node).add(poseOf(node))
        }
        return parts
    }

    // Along its route at an even pace within each leg, eased in and out over the whole.
    private slide(
        id: PawnId,
        route: Point[],
        quick: boolean,
        timeline: Timeline,
        touched: Set<SVGElement>
    ) {
        const { piece } = this.partsOf(this.pawnNodes, id, touched)
        if (piece === undefined) throw Error(`Pawn ${id} is drawn before it moves`)
        const legs = route.slice(1).map((point, index) => {
            const from = route[index]
            return Math.hypot(point.x - from.x, point.y - from.y)
        })
        const length = legs.reduce((sum, leg) => sum + leg, 0)
        const squares = length / CELL
        const duration = quick
            ? QUICK
            : Math.min(SLIDE.most, SLIDE.base + SLIDE.perSquare * squares)
        const pose = poseOf(piece)
        const along = {
            at: 0,
            get u() {
                return this.at
            },
            set u(u: number) {
                this.at = u
                let left = u * length
                for (const [index, leg] of legs.entries()) {
                    const a = route[index]
                    const b = route[index + 1]
                    if (left <= leg || index === legs.length - 1) {
                        const t = leg === 0 ? 1 : Math.min(1, left / leg)
                        pose.x = a.x + (b.x - a.x) * t
                        pose.y = a.y + (b.y - a.y) * t
                        return
                    }
                    left -= leg
                }
            }
        }
        this.tweened.add(along)
        timeline.to(along, { u: 1, duration, ease: quick ? 'power1.inOut' : 'power2.inOut' }, 0)
    }

    // From above its square, opaque within the first quarter of its fall, with a small bounce;
    // its shadow waits on the tiles and darkens as it lands.
    private dropPawn(
        id: PawnId,
        view: BoardView,
        quick: boolean,
        timeline: Timeline,
        touched: Set<SVGElement>
    ) {
        const { body, shadow } = this.partsOf(this.pawnNodes, id, touched)
        if (body === undefined || shadow === undefined) {
            throw Error(`Pawn ${id} is drawn before it drops`)
        }
        const fall = quick ? QUICK : PAWN_DROP.fall
        const height = this.dropHeight(view, PAWN_DROP.height)
        this.drop(
            body,
            shadow,
            height,
            fall,
            quick ? 0 : PAWN_DROP.bounce,
            PAWN_DROP.settle,
            timeline
        )
    }

    private dropStick(
        key: string,
        view: BoardView,
        quick: boolean,
        timeline: Timeline,
        touched: Set<SVGElement>
    ) {
        const { body, shadow } = this.partsOf(this.fenceNodes, key, touched)
        if (body === undefined || shadow === undefined) {
            throw Error(`Fence ${key} is drawn before it drops`)
        }
        const fall = quick ? QUICK : STICK_DROP.fall
        const height = this.dropHeight(view, STICK_DROP.height)
        this.drop(
            body,
            shadow,
            height,
            fall,
            quick ? 0 : STICK_DROP.bounce,
            STICK_DROP.settle,
            timeline
        )
    }

    // Seen from straight above, a piece cannot rise up the screen: it falls from a little larger.
    private dropHeight(view: BoardView, squares: number): number {
        return view.flat ? 0 : view.lift(squares)
    }

    private drop(
        body: SVGGElement,
        shadow: SVGGElement,
        height: number,
        fall: number,
        bounce: number,
        settle: number,
        timeline: Timeline
    ) {
        const flat = height === 0
        timeline.fromTo(
            poseOf(body),
            flat ? { scale: 1.3 } : { y: -height },
            {
                ...(flat ? { scale: 1 } : { y: 0 }),
                duration: fall,
                ease: 'power2.in',
                immediateRender: true
            },
            0
        )
        timeline.fromTo(
            body,
            { opacity: 0 },
            { opacity: 1, duration: fall / 4, ease: 'none', immediateRender: true },
            0
        )
        timeline.fromTo(
            shadow,
            { opacity: 0.2 },
            { opacity: 1, duration: fall, ease: 'power1.in', immediateRender: true },
            0
        )
        timeline.fromTo(
            poseOf(shadow),
            { scale: 0.6 },
            { scale: 1, duration: fall, ease: 'power1.in', immediateRender: true },
            0
        )
        if (bounce === 0 || flat) return
        timeline.to(poseOf(body), { y: -bounce, duration: settle / 2, ease: 'power1.out' }, fall)
        timeline.to(
            poseOf(body),
            { y: 0, duration: settle / 2, ease: 'power1.in' },
            fall + settle / 2
        )
    }

    // Undoing a drop: the piece rises as it fades, its shadow shrinking under it.
    private liftPawn(id: PawnId, view: BoardView, timeline: Timeline, touched: Set<SVGElement>) {
        const { body, shadow } = this.partsOf(this.pawnNodes, id, touched)
        if (body === undefined || shadow === undefined) {
            throw Error(`Pawn ${id} is drawn before it lifts`)
        }
        this.lift(body, shadow, view, timeline)
    }

    private liftStick(key: string, view: BoardView, timeline: Timeline, touched: Set<SVGElement>) {
        const { body, shadow } = this.partsOf(this.fenceNodes, key, touched)
        if (body === undefined || shadow === undefined) {
            throw Error(`Fence ${key} is drawn before it lifts`)
        }
        this.lift(body, shadow, view, timeline)
    }

    private lift(body: SVGGElement, shadow: SVGGElement, view: BoardView, timeline: Timeline) {
        const rise = this.dropHeight(view, LIFT)
        if (rise === 0) {
            timeline.to(poseOf(body), { scale: 1.25, duration: QUICK, ease: 'power1.out' }, 0)
        } else {
            timeline.to(poseOf(body), { y: -rise, duration: QUICK, ease: 'power1.out' }, 0)
        }
        timeline.to(body, { opacity: 0, duration: QUICK, ease: 'power2.in' }, 0)
        timeline.to(shadow, { opacity: 0, duration: QUICK, ease: 'power1.in' }, 0)
        timeline.to(poseOf(shadow), { scale: 0.6, duration: QUICK, ease: 'power1.in' }, 0)
    }
}
