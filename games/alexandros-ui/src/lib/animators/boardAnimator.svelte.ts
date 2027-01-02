import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type { GameAction, Point } from '@tabletop/common'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import {
    DARK_WALLS,
    type Guard,
    type HydratedAlexandrosGameState,
    isLevyTaxes,
    isMarch,
    type LevyTaxes,
    type LineId,
    lineJoining,
    lineOf,
    type March,
    type SpaceId
} from '@tabletop/alexandros'
import { labelSpace, pointAt } from '$lib/board/layout.js'
import { builtPart } from '$lib/board/wallImages.js'
import type { AlexandrosGameSession } from '$lib/model/session.svelte.js'
import { type Pose, poseOf, REST, setPose } from './svgPose.js'

type Step = TransitionStep<HydratedAlexandrosGameState, AnimationContext>

export type ShownGuard = Guard & { playerId: string }
export type NewWall = { id: LineId; start: Point; end: Point; red: boolean }
export type Payment = { spaceId: SpaceId; playerId: string; value: number }

// A march takes this long a line, and no longer than this in all.
const LINE_TIME = 0.24
const MARCH_TIME = 1
// His horse rocks this far either way at each line, in degrees.
const CANTER = 5
const LIFT = { time: 0.3, height: 46 }
const DROP = { time: 0.32, height: 52 }
const PAY = { time: 1, rise: 34 }
const QUICK = 0.16

export function guardKey(guard: ShownGuard): string {
    return `${guard.playerId}-${guard.id}-${guard.spaceId}`
}

export function guardsOn(state: HydratedAlexandrosGameState): ShownGuard[] {
    return state.players.flatMap(({ playerId, guards }) =>
        guards.map((guard) => ({ ...guard, playerId }))
    )
}

// Whose each province is and what it is worth, the walls and guards, and where Alexander stands: as
// the state shown has them, but for what a step moves, from the moment it moves it until the state
// it leads to is shown.
export class BoardAnimator {
    ground: HydratedAlexandrosGameState = $derived.by(() => this.session.gameState)
    alexander: Point = $derived.by(() => pointAt(this.session.gameState.alexander))
    newWalls: readonly NewWall[] = $derived.by(() => this.none<NewWall>())
    goingWalls: readonly LineId[] = $derived.by(() => this.none<LineId>())
    arriving: readonly ShownGuard[] = $derived.by(() => this.none<ShownGuard>())
    payments: readonly Payment[] = $derived.by(() => this.none<Payment>())

    private alexanderNode: SVGElement | undefined
    private readonly guardNodes = new Map<string, SVGElement>()
    private readonly wallNodes = new Map<LineId, SVGElement>()
    private readonly paymentNodes = new Map<SpaceId, SVGElement>()
    private timeline: gsap.core.Timeline | undefined
    private readonly touched = new Set<SVGElement>()
    private abandoned: object | undefined
    private readonly listener = (step: Step) => this.present(step)

    constructor(private readonly session: AlexandrosGameSession) {}

    private none<T>(): readonly T[] {
        void this.session.gameState
        return []
    }

    readonly attach: Attachment = () => {
        const interrupter = { abandon: () => this.abandon() }
        this.session.addGameStateChangeListener(this.listener)
        this.session.interrupters.add(interrupter)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.session.interrupters.delete(interrupter)
            this.stop()
        }
    }

    readonly alexanderAt: Attachment<SVGElement> = (node) => {
        this.alexanderNode = node
        return () => {
            if (this.alexanderNode === node) this.alexanderNode = undefined
        }
    }

    guardAt(key: string): Attachment<SVGElement> {
        return registered(this.guardNodes, key)
    }

    wallAt(id: LineId): Attachment<SVGElement> {
        return registered(this.wallNodes, id)
    }

    paymentAt(spaceId: SpaceId): Attachment<SVGElement> {
        return registered(this.paymentNodes, spaceId)
    }

    private abandon() {
        this.abandoned = this.session.gameState
        this.stop()
    }

    private stop() {
        this.timeline?.kill()
        this.timeline = undefined
        this.rest()
        const shown = this.session.gameState
        this.ground = shown
        this.alexander = pointAt(shown.alexander)
        this.newWalls = []
        this.goingWalls = []
        this.arriving = []
        this.payments = []
    }

    private rest() {
        for (const node of this.touched) {
            setPose(node, REST)
            node.style.opacity = ''
        }
        this.touched.clear()
    }

    private async present({ kind, from, to, action, animationContext }: Step) {
        if (
            from === undefined ||
            kind === 'initial' ||
            kind === 'reconciliation' ||
            kind === 'view-switch' ||
            kind === 'edit' ||
            prefersReducedMotion.current
        ) {
            return
        }
        const shown = this.session.gameState
        if (this.abandoned === shown) return
        this.abandoned = undefined
        const started = performance.now()
        const timeline = gsap.timeline()
        this.timeline = timeline

        const change = this.changeBetween(from, to)
        this.showChange(from, to, change, action)
        await tick()
        if (this.timeline !== timeline) return

        if (isMarch(action)) this.march(timeline, action, change)
        else this.shift(timeline, change)
        this.moveGuards(timeline, to, change, action !== undefined, kind === 'own-action')
        if (isLevyTaxes(action)) this.pay(timeline)

        // Drawing what is about to move takes a moment, which the motion does not lose.
        const waited = (performance.now() - started) / 1000
        animationContext.actionTimeline.add(timeline, Math.min(action ? 0.1 : 0.01, waited))
        animationContext.afterAnimations(() => {
            if (this.timeline !== timeline) return
            this.timeline = undefined
            if (this.session.gameState !== shown) return
            this.ground = to
            this.alexander = pointAt(to.alexander)
            this.rest()
        })
    }

    private changeBetween(from: HydratedAlexandrosGameState, to: HydratedAlexandrosGameState) {
        const [before, after] = [new Set(from.walls), new Set(to.walls)]
        const [stood, stands] = [guardsOn(from), guardsOn(to)]
        const [stoodKeys, standsKeys] = [
            new Set(stood.map(guardKey)),
            new Set(stands.map(guardKey))
        ]
        return {
            built: to.walls.filter((id) => !before.has(id)),
            gone: from.walls.filter((id) => !after.has(id)),
            came: stands.filter((guard) => !stoodKeys.has(guardKey(guard))),
            left: stood.filter((guard) => !standsKeys.has(guardKey(guard))),
            alexander: { from: pointAt(from.alexander), to: pointAt(to.alexander) }
        }
    }

    private showChange(
        from: HydratedAlexandrosGameState,
        to: HydratedAlexandrosGameState,
        change: Change,
        action: GameAction | undefined
    ) {
        this.ground = from
        this.alexander = change.alexander.from
        const steps = isMarch(action) ? stepsOf(action.route) : new Map<LineId, WallEnds>()
        this.newWalls = change.built.map((id) => {
            const line = lineOf(id)
            const { start, end } = steps.get(id) ?? {
                start: pointAt(line.from),
                end: pointAt(line.to)
            }
            return { id, start, end, red: to.walls.indexOf(id) >= DARK_WALLS }
        })
        this.goingWalls = change.gone
        this.arriving = change.came
        this.payments = isLevyTaxes(action) ? paymentsOf(from, action) : []
    }

    // Alexander walks the route and the walls rise behind him.
    private march(timeline: gsap.core.Timeline, { route }: March, change: Change) {
        const points = route.map(pointAt)
        const origin = points[0]
        const node = this.alexanderNode
        if (origin === undefined || node === undefined) return
        const lines = points.length - 1
        const pose = this.touch(node)
        const walls = this.newWalls.flatMap((wall) => {
            const node = this.wallNodes.get(wall.id)
            const at = points.findIndex(({ x, y }) => x === wall.start.x && y === wall.start.y)
            return node === undefined
                ? []
                : [{ wall, node, part: node.querySelector('polygon'), at }]
        })
        const walk = {
            along: 0,
            get u() {
                return this.along
            },
            set u(along: number) {
                this.along = along
                const step = Math.min(Math.floor(along), lines - 1)
                const [a, b] = [points[step], points[step + 1]]
                if (a === undefined || b === undefined) return
                pose.x = a.x + (b.x - a.x) * (along - step) - origin.x
                pose.y = a.y + (b.y - a.y) * (along - step) - origin.y
                pose.angle = Math.sin(along * Math.PI * 2) * CANTER
                for (const { wall, node, part, at } of walls) {
                    const grown = Math.min(1, Math.max(0, along - at))
                    const end = {
                        x: wall.start.x + (wall.end.x - wall.start.x) * grown,
                        y: wall.start.y + (wall.end.y - wall.start.y) * grown
                    }
                    part?.setAttribute('points', builtPart(wall.start, end))
                    node.style.visibility = grown > 0.04 ? '' : 'hidden'
                }
            }
        }
        walk.u = 0
        const time = Math.min(MARCH_TIME, LINE_TIME * lines + 0.12)
        timeline.to(walk, { u: lines, duration: time, ease: 'power1.inOut' }, 0)
        const { to } = change.alexander
        timeline.set(pose, { x: to.x - origin.x, y: to.y - origin.y, angle: 0 }, time)
    }

    // A step with no march to show slides Alexander straight and fades the walls.
    private shift(timeline: gsap.core.Timeline, change: Change) {
        const { from, to } = change.alexander
        const node = this.alexanderNode
        if (node !== undefined && (from.x !== to.x || from.y !== to.y)) {
            const pose = this.touch(node)
            timeline.to(
                pose,
                { x: to.x - from.x, y: to.y - from.y, duration: QUICK, ease: 'power2.inOut' },
                0
            )
        }
        for (const [ids, opacity] of [
            [change.built, [0, 1]],
            [change.gone, [1, 0]]
        ] as const) {
            for (const id of ids) {
                const line = this.wallNodes.get(id)
                if (line === undefined) continue
                timeline.fromTo(
                    line,
                    { opacity: opacity[0] },
                    { opacity: opacity[1], duration: QUICK, ease: 'none', immediateRender: true },
                    0
                )
            }
        }
    }

    // Guards turned out or recalled are lifted off, then the new ones are set down and the province
    // takes their colour. A player's own were standing there already as they chose.
    private moveGuards(
        timeline: gsap.core.Timeline,
        to: HydratedAlexandrosGameState,
        change: Change,
        full: boolean,
        staged: boolean
    ) {
        for (const guard of change.left) {
            const node = this.guardNodes.get(guardKey(guard))
            if (node === undefined) continue
            const pose = this.touch(node)
            const time = full ? LIFT.time : QUICK
            timeline.to(pose, { y: -LIFT.height, scale: 1.2, duration: time, ease: 'power1.in' }, 0)
            timeline.to(node, { opacity: 0, duration: time * 0.5, ease: 'none' }, time * 0.5)
        }
        const start = full && change.left.length > 0 ? LIFT.time * 0.7 : 0
        for (const [index, guard] of (staged ? [] : change.came).entries()) {
            const node = this.guardNodes.get(guardKey(guard))
            if (node === undefined) continue
            const pose = this.touch(node)
            const at = full ? start + index * 0.1 : 0
            const time = full ? DROP.time : QUICK
            setPose(node, { y: -DROP.height, scale: 1.25 })
            node.style.opacity = '0'
            timeline.to(node, { opacity: 1, duration: time * 0.4, ease: 'none' }, at)
            timeline.to(pose, { y: 0, scale: 1, duration: time, ease: 'power2.in' }, at)
        }
        if (change.came.length > 0 || change.left.length > 0) {
            const landing = full
                ? start + (change.came.length > 0 && !staged ? DROP.time : LIFT.time * 0.3)
                : QUICK / 2
            timeline.call(() => (this.ground = to), undefined, landing)
        }
    }

    private pay(timeline: gsap.core.Timeline) {
        for (const node of this.paymentNodes.values()) {
            const pose = this.touch(node)
            setPose(node, { scale: 0.6 })
            node.style.opacity = '0'
            timeline.to(node, { opacity: 1, duration: 0.12, ease: 'none' }, 0)
            timeline.to(pose, { scale: 1.15, duration: 0.22, ease: 'back.out(2)' }, 0)
            timeline.to(pose, { y: -PAY.rise, duration: PAY.time - 0.25, ease: 'power1.out' }, 0.25)
            timeline.to(node, { opacity: 0, duration: 0.25, ease: 'none' }, PAY.time - 0.25)
        }
    }

    private touch(node: SVGElement): Pose {
        this.touched.add(node)
        return poseOf(node)
    }
}

type WallEnds = { start: Point; end: Point }
type Change = {
    built: readonly LineId[]
    gone: readonly LineId[]
    came: readonly ShownGuard[]
    left: readonly ShownGuard[]
    alexander: { from: Point; to: Point }
}

function registered<K, N extends SVGElement>(nodes: Map<K, N>, key: K): Attachment<N> {
    return (node) => {
        nodes.set(key, node)
        return () => {
            if (nodes.get(key) === node) nodes.delete(key)
        }
    }
}

// Each line of a route from the end Alexander comes to first.
function stepsOf(route: readonly number[]): Map<LineId, WallEnds> {
    const steps = new Map<LineId, WallEnds>()
    for (const [index, to] of route.entries()) {
        const from = route[index - 1]
        if (from === undefined) continue
        const line = lineJoining(from, to)
        if (line !== undefined) steps.set(line, { start: pointAt(from), end: pointAt(to) })
    }
    return steps
}

function paymentsOf(state: HydratedAlexandrosGameState, levy: LevyTaxes): Payment[] {
    const map = state.provinceMap()
    return (levy.metadata?.incomes ?? []).flatMap(({ playerId, provinces }) =>
        provinces.flatMap(({ guardSpaceId, value }) => {
            const spaceId = labelSpace(map.provinceOf(guardSpaceId).spaces, [guardSpaceId])
            return value > 0 && spaceId !== undefined ? [{ spaceId, playerId, value }] : []
        })
    )
}
