import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import type { Point } from '@tabletop/common'
import type { HydratedGnosticaGameState, Pyramid, Territory } from '@tabletop/gnostica'
import type { GnosticaGameSession } from '$lib/model/session.svelte.js'
import { placePieces, screenCentre, type PlacedPiece } from '$lib/board/placement.js'
import { poseOf, setPose } from './svgPose.js'
import { TEMPO } from './tempo.js'

type Step = TransitionStep<HydratedGnosticaGameState, AnimationContext>

// A page load, a sync with the server or a switch of view shows the table as it is, unmoved.
const ANIMATED_KINDS: ReadonlySet<TransitionKind> = new Set<TransitionKind>([
    'own-action',
    'other-action',
    'undo',
    'history',
    'exploration'
])

const MOVE = 0.42 * TEMPO
const DROP = 0.3 * TEMPO
const QUICK = 0.18
const LIFT = 48

// A pyramid or card on its way off the board, drawn where it stood while it fades.
export type LeavingPiece = PlacedPiece
export type LeavingCard = { territory: Territory; at: Point }

// Moves the board from one state to the next: the incoming state is drawn at once, and each
// pyramid and card that moved slides from where it stood; new ones drop in, and those that left
// rise and fade from where they were.
export class BoardAnimator {
    // The state the board draws while a move plays; any new state shown takes over from it.
    shown: HydratedGnosticaGameState | undefined = $derived.by(() => {
        void this.session.gameState
        return undefined
    })
    leavingPieces: LeavingPiece[] = $derived.by(() => {
        void this.session.gameState
        return []
    })
    leavingCards: LeavingCard[] = $derived.by(() => {
        void this.session.gameState
        return []
    })

    private readonly pieceNodes = new Map<number, SVGGElement>()
    private readonly cardNodes = new Map<number, SVGGElement>()
    private readonly leavingPieceNodes = new Map<number, SVGGElement>()
    private readonly leavingCardNodes = new Map<number, SVGGElement>()
    private readonly listener = (step: Step) => this.onGameStateChange(step)
    private running: gsap.core.Timeline | undefined
    private touched: SVGGElement[] = []

    constructor(private readonly session: GnosticaGameSession) {}

    readonly attach: Attachment = () => {
        this.session.addGameStateChangeListener(this.listener)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.stop()
        }
    }

    piece(pieceId: number): Attachment<SVGGElement> {
        return (node) => this.register(this.pieceNodes, pieceId, node)
    }

    card(cardId: number): Attachment<SVGGElement> {
        return (node) => this.register(this.cardNodes, cardId, node)
    }

    leavingPiece(pieceId: number): Attachment<SVGGElement> {
        return (node) => this.register(this.leavingPieceNodes, pieceId, node)
    }

    leavingCard(cardId: number): Attachment<SVGGElement> {
        return (node) => this.register(this.leavingCardNodes, cardId, node)
    }

    private register(nodes: Map<number, SVGGElement>, key: number, node: SVGGElement) {
        nodes.set(key, node)
        return () => {
            if (nodes.get(key) === node) nodes.delete(key)
        }
    }

    private async onGameStateChange(step: Step) {
        try {
            await this.present(step)
        } catch (error) {
            this.stop()
            throw error
        }
    }

    private async present({ kind, from, to, action, animationContext }: Step) {
        this.stop()
        if (from === undefined || !ANIMATED_KINDS.has(kind) || prefersReducedMotion.current) return
        const quick = action === undefined
        const layout = this.session.layout
        const view = this.session.view
        const before = new Map(
            placePieces(from, layout, view).map((placed) => [placed.pyramid.id, placed])
        )
        const after = new Map(
            placePieces(to, layout, view).map((placed) => [placed.pyramid.id, placed])
        )
        const cardAt = (territory: Territory) => screenCentre(layout, view, territory)
        const fromCards = new Map(from.board.territories.map((t) => [t.cardId, t]))
        const toCards = new Map(to.board.territories.map((t) => [t.cardId, t]))

        this.shown = to
        this.leavingPieces = [...before.values()].filter((placed) => !after.has(placed.pyramid.id))
        this.leavingCards = [...fromCards.values()]
            .filter((territory) => {
                const now = toCards.get(territory.cardId)
                return now === undefined
            })
            .map((territory) => ({ territory, at: cardAt(territory) }))
        await tick()

        const timeline = gsap.timeline()
        const move = quick ? QUICK : MOVE
        const drop = quick ? QUICK : DROP

        for (const [pieceId, placed] of after) {
            const node = this.pieceNodes.get(pieceId)
            if (!node) continue
            const was = before.get(pieceId)
            if (was) {
                const dx = was.at.x - placed.at.x
                const dy = was.at.y - placed.at.y
                if (dx !== 0 || dy !== 0) {
                    this.slide(timeline, node, dx, dy, move)
                } else if (!samePiece(was.pyramid, placed.pyramid)) {
                    this.pop(timeline, node, quick)
                }
            } else {
                this.dropIn(timeline, node, drop, quick ? 0 : move * 0.4)
            }
        }
        for (const leaving of this.leavingPieces) {
            const node = this.leavingPieceNodes.get(leaving.pyramid.id)
            if (node) this.liftOut(timeline, node, drop)
        }
        for (const [cardId, territory] of toCards) {
            const node = this.cardNodes.get(cardId)
            if (!node) continue
            const was = fromCards.get(cardId)
            if (was) {
                const start = cardAt(was)
                const end = cardAt(territory)
                if (start.x !== end.x || start.y !== end.y) {
                    this.slide(timeline, node, start.x - end.x, start.y - end.y, move)
                }
            } else {
                this.dropIn(timeline, node, drop, 0)
            }
        }
        for (const leaving of this.leavingCards) {
            const node = this.leavingCardNodes.get(leaving.territory.cardId)
            if (node) this.liftOut(timeline, node, drop)
        }

        this.running = timeline
        animationContext.actionTimeline.add(timeline, 0)
        animationContext.afterAnimations(() => this.settle())
    }

    private slide(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        dx: number,
        dy: number,
        time: number
    ) {
        this.touched.push(node)
        setPose(node, { x: dx, y: dy })
        timeline.to(poseOf(node), { x: 0, y: 0, duration: time, ease: 'power2.inOut' }, 0)
    }

    private dropIn(timeline: gsap.core.Timeline, node: SVGGElement, time: number, at: number) {
        this.touched.push(node)
        setPose(node, { y: -LIFT })
        gsap.set(node, { opacity: 0 })
        timeline.to(poseOf(node), { y: 0, duration: time, ease: 'power2.in' }, at)
        timeline.to(node, { opacity: 1, duration: time * 0.4, ease: 'none' }, at)
    }

    private liftOut(timeline: gsap.core.Timeline, node: SVGGElement, time: number) {
        this.touched.push(node)
        timeline.to(poseOf(node), { y: -LIFT, duration: time, ease: 'power1.in' }, 0)
        timeline.to(node, { opacity: 0, duration: time * 0.6, ease: 'none' }, time * 0.4)
    }

    // A pyramid turned in place, or swapped for another size, swells a moment to show it changed.
    private pop(timeline: gsap.core.Timeline, node: SVGGElement, quick: boolean) {
        this.touched.push(node)
        const time = quick ? QUICK / 2 : 0.16 * TEMPO
        timeline.to(poseOf(node), { scale: 1.14, duration: time, ease: 'power1.out' }, 0)
        timeline.to(poseOf(node), { scale: 1, duration: time, ease: 'power1.in' }, time)
    }

    private settle() {
        for (const node of this.touched) {
            gsap.killTweensOf(poseOf(node))
            setPose(node, { x: 0, y: 0, scale: 1 })
            gsap.set(node, { clearProps: 'opacity' })
        }
        this.touched = []
        this.running = undefined
    }

    private stop() {
        this.running?.kill()
        this.settle()
    }
}

function samePiece(a: Pyramid, b: Pyramid): boolean {
    return a.x === b.x && a.y === b.y && a.facing === b.facing
}
