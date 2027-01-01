import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type { Point } from '@tabletop/common'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import {
    type FollowerId,
    type HydratedKingIsDeadGameState,
    type Region,
    REGIONS,
    type Struggle
} from '@tabletop/king-is-dead'
import { orderPlace, type Places, placesOf, type Stand } from '$lib/board/layout.js'
import type { KingIsDeadGameSession } from '$lib/model/session.svelte.js'
import type { CourtFlights } from './courtFlights.svelte.js'
import { type Pose, poseOf, REST, setPose } from './svgPose.js'

type Step = TransitionStep<HydratedKingIsDeadGameState, AnimationContext>

const MOVE = { time: 0.52, apart: 0.07, lift: 1.22 }
const STAGE_TIME = 0.24
const QUICK = 0.16
// A struggle: the banner comes down, its colour runs over the region, and everybody leaves.
const BANNER = { time: 0.34, height: 70 }
const WASH = { at: 0.26, time: 0.55, edge: 0.3 }
const DISPERSE = { at: 0.5, time: 0.5, apart: 0.035 }

type Shown = {
    places: Places
    undecided: readonly Region[]
    negotiated: readonly Region[]
    struggles: readonly Struggle[]
}

function shownIn(state: HydratedKingIsDeadGameState): Shown {
    return {
        places: placesOf({ followers: state.followers, supply: state.supply() }),
        undecided: state.undecided,
        negotiated: state.negotiated,
        struggles: state.struggles
    }
}

// Followers, the order of the struggles and the regions won: as the state shown and the choices
// made on it have them, but for what a step moves, from when it moves it until the state it leads
// to is shown.
export class BoardAnimator {
    places: Places = $derived.by(() => placesOf(this.session.arrangement))
    undecided: readonly Region[] = $derived.by(() => this.session.arrangement.undecided)
    negotiated: readonly Region[] = $derived.by(() => this.session.gameState.negotiated)
    struggles: readonly Struggle[] = $derived.by(() => this.session.gameState.struggles)
    // Drawn last, over everyone they pass.
    moving: ReadonlySet<FollowerId> = $derived.by(() => this.none())

    private readonly nodes = new Map<FollowerId, SVGElement>()
    private readonly orderNodes = new Map<Region, SVGElement>()
    private readonly bannerNodes = new Map<Region, SVGElement>()
    private readonly washNodes = new Map<Region, SVGElement>()
    private readonly edgeNodes = new Map<Region, SVGElement>()
    private timeline: gsap.core.Timeline | undefined
    private readonly staged = new Set<gsap.core.Tween>()
    private readonly touched = new Set<SVGElement>()
    private abandoned: object | undefined
    private readonly listener = (step: Step) => this.present(step)

    constructor(
        private readonly session: KingIsDeadGameSession,
        private readonly courts: CourtFlights
    ) {}

    private none(): ReadonlySet<FollowerId> {
        void this.session.gameState
        return new Set()
    }

    readonly attach: Attachment = () => {
        const interrupter = { abandon: () => this.abandon() }
        const follower = { staging: () => this.followStaging() }
        this.session.addGameStateChangeListener(this.listener)
        this.session.interrupters.add(interrupter)
        this.session.stagingFollowers.add(follower)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.session.interrupters.delete(interrupter)
            this.session.stagingFollowers.delete(follower)
            this.stop()
        }
    }

    followerAt(id: FollowerId): Attachment<SVGElement> {
        return registered(this.nodes, id)
    }

    orderAt(region: Region): Attachment<SVGElement> {
        return registered(this.orderNodes, region)
    }

    bannerAt(region: Region): Attachment<SVGElement> {
        return registered(this.bannerNodes, region)
    }

    washAt(region: Region): Attachment<SVGElement> {
        return registered(this.washNodes, region)
    }

    edgeAt(region: Region): Attachment<SVGElement> {
        return registered(this.edgeNodes, region)
    }

    private abandon() {
        this.abandoned = this.session.gameState
        this.stop()
    }

    private stop() {
        this.timeline?.kill()
        this.timeline = undefined
        this.rest()
        this.show(shownIn(this.session.gameState))
        this.moving = new Set()
    }

    private show({ places, undecided, negotiated, struggles }: Shown) {
        this.places = places
        this.undecided = undecided
        this.negotiated = negotiated
        this.struggles = struggles
    }

    private rest() {
        for (const tween of this.staged) tween.kill()
        this.staged.clear()
        for (const node of this.touched) {
            setPose(node, REST)
            node.style.opacity = ''
        }
        this.touched.clear()
    }

    private touch(node: SVGElement): Pose {
        this.touched.add(node)
        return poseOf(node)
    }

    // A choice moves followers at once: each slides from where it stood to where it now does.
    private async followStaging() {
        if (this.session.updatingVisibleState || prefersReducedMotion.current) return
        const [places, undecided] = [this.places, this.undecided]
        await tick()
        if (this.session.updatingVisibleState) return
        const slide = (node: SVGElement | undefined, from: Point, to: Point, swell = 1) => {
            if (node === undefined) return
            const pose = this.touch(node)
            setPose(node, {
                x: pose.x + from.x - to.x,
                y: pose.y + from.y - to.y,
                scale: pose.scale * swell
            })
            const tween = gsap.to(pose, {
                x: 0,
                y: 0,
                scale: 1,
                duration: STAGE_TIME,
                ease: 'power2.out',
                overwrite: true,
                onComplete: () => this.staged.delete(tween)
            })
            this.staged.add(tween)
        }
        for (const { id, from, to } of changedPlaces(places, this.places)) {
            slide(this.nodes.get(id), from, to, from.size / to.size)
        }
        for (const { region, from, to } of changedOrder(undecided, this.undecided)) {
            slide(this.orderNodes.get(region), from, to)
        }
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
        const state = this.session.gameState
        if (this.abandoned === state) return
        this.abandoned = undefined
        const started = performance.now()
        const timeline = gsap.timeline()
        this.timeline = timeline

        // What is on the table now, choices made included, and where this step takes it.
        const before: Shown = {
            places: this.places,
            undecided: this.undecided,
            negotiated: this.negotiated,
            struggles: this.struggles
        }
        const after = shownIn(to)
        const full = action !== undefined
        const won = after.struggles.slice(before.struggles.length)
        const moves = changedPlaces(before.places, after.places)
        const summoned = [...before.places.keys()].filter((id) => !after.places.has(id))
        const dismissed = [...after.places.keys()].filter((id) => !before.places.has(id))

        this.rest()
        this.show({
            ...after,
            places: new Map([...before.places, ...after.places]),
            negotiated: before.negotiated
        })
        this.moving = new Set(moves.map(({ id }) => id))
        for (const { id, from: start, to: end } of moves) {
            const node = this.nodes.get(id)
            if (node) setPose(node, offsetFrom(start, end))
        }
        await tick()
        if (this.timeline !== timeline) return

        if (full && won.length > 0) this.struggle(timeline, won, moves)
        else this.shift(timeline, moves, won, full)
        this.reorder(timeline, before.undecided, this.undecided, full)
        const court = { from, to, full }
        for (const [ids, fly] of [
            [summoned, this.courts.summon],
            [dismissed, this.courts.dismiss]
        ] as const) {
            for (const id of ids) {
                const node = this.nodes.get(id)
                if (node === undefined) continue
                this.touched.add(node)
                fly(timeline, id, node, court)
            }
        }

        // Drawing what is about to move takes a moment, which the motion does not lose.
        const waited = (performance.now() - started) / 1000
        animationContext.actionTimeline.add(timeline, Math.min(full ? 0.1 : 0.01, waited))
        animationContext.afterAnimations(() => {
            if (this.timeline !== timeline) return
            this.timeline = undefined
            if (this.session.gameState !== state) return
            this.rest()
            this.show(after)
            this.moving = new Set()
        })
    }

    private shift(
        timeline: gsap.core.Timeline,
        moves: readonly Move[],
        won: readonly Struggle[],
        full: boolean
    ) {
        // Those who cross the map go first, one after another; the rest close ranks beneath them.
        const far = moves.filter(({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y) > 60)
        for (const move of moves) {
            const node = this.nodes.get(move.id)
            if (node === undefined) continue
            const order = far.indexOf(move)
            const at = full ? Math.max(0, order) * MOVE.apart : 0
            const time = full ? MOVE.time : QUICK
            this.cross(timeline, node, move, at, time, order >= 0 && full)
        }
        for (const { region } of won) {
            for (const nodes of [this.bannerNodes, this.washNodes, this.edgeNodes]) {
                const node = nodes.get(region)
                if (node) this.fadeIn(timeline, node, 0, QUICK)
            }
        }
    }

    private cross(
        timeline: gsap.core.Timeline,
        node: SVGElement,
        { from, to }: Move,
        at: number,
        time: number,
        lifted: boolean
    ) {
        const pose = this.touch(node)
        setPose(node, offsetFrom(from, to))
        timeline.to(pose, { x: 0, y: 0, duration: time, ease: 'power2.inOut' }, at)
        if (!lifted) {
            timeline.to(pose, { scale: 1, duration: time, ease: 'power2.inOut' }, at)
            return
        }
        timeline.to(pose, { scale: MOVE.lift, duration: time * 0.45, ease: 'power2.out' }, at)
        timeline.to(pose, { scale: 1, duration: time * 0.45, ease: 'power2.in' }, at + time * 0.55)
    }

    private struggle(
        timeline: gsap.core.Timeline,
        won: readonly Struggle[],
        moves: readonly Move[]
    ) {
        for (const { region } of won) {
            const banner = this.bannerNodes.get(region)
            if (banner) {
                const pose = this.touch(banner)
                setPose(banner, { y: -BANNER.height, scale: 1.3 })
                this.fadeIn(timeline, banner, 0, BANNER.time * 0.4)
                timeline.to(pose, { y: 0, scale: 1, duration: BANNER.time, ease: 'power2.in' }, 0)
                timeline.to(pose, { sy: 0.9, duration: 0.07, ease: 'power1.out' }, BANNER.time)
                timeline.to(
                    pose,
                    { sy: 1, duration: 0.16, ease: 'back.out(3)' },
                    BANNER.time + 0.07
                )
            }
            const wash = this.washNodes.get(region)
            if (wash) {
                const pose = this.touch(wash)
                setPose(wash, { scale: 0.02 })
                timeline.to(pose, { scale: 1, duration: WASH.time, ease: 'power2.out' }, WASH.at)
            }
            const edge = this.edgeNodes.get(region)
            if (edge) this.fadeIn(timeline, edge, WASH.at + WASH.time * 0.5, WASH.edge)
        }
        for (const [index, move] of moves.entries()) {
            const node = this.nodes.get(move.id)
            if (node === undefined) continue
            const at = DISPERSE.at + index * DISPERSE.apart
            this.cross(timeline, node, move, at, DISPERSE.time, false)
        }
    }

    private reorder(
        timeline: gsap.core.Timeline,
        before: readonly Region[],
        after: readonly Region[],
        full: boolean
    ) {
        for (const { region, from, to } of changedOrder(before, after)) {
            const node = this.orderNodes.get(region)
            if (node === undefined) continue
            const pose = this.touch(node)
            setPose(node, { x: from.x - to.x, y: from.y - to.y })
            timeline.to(
                pose,
                { x: 0, y: 0, duration: full ? MOVE.time : QUICK, ease: 'power2.inOut' },
                0
            )
        }
    }

    private fadeIn(timeline: gsap.core.Timeline, node: SVGElement, at: number, time: number) {
        this.touched.add(node)
        node.style.opacity = '0'
        timeline.to(node, { opacity: 1, duration: time, ease: 'none' }, at)
    }
}

type Move = { id: FollowerId; from: Stand; to: Stand }

function offsetFrom(from: Stand, to: Stand): Partial<Pose> {
    return { x: from.x - to.x, y: from.y - to.y, scale: from.size / to.size }
}

function changedPlaces(before: Places, after: Places): Move[] {
    return [...after].flatMap(([id, to]) => {
        const from = before.get(id)
        const same = from?.x === to.x && from.y === to.y && from.size === to.size
        return from === undefined || same ? [] : [{ id, from, to }]
    })
}

// Regions are only ever taken off the front of the order, so places are counted from its end.
function changedOrder(before: readonly Region[], after: readonly Region[]) {
    return after.flatMap((region) => {
        const [was, is] = [before, after].map((order) => order.length - order.indexOf(region))
        if (!before.includes(region) || was === is || was === undefined || is === undefined) {
            return []
        }
        return [
            { region, from: orderPlace(REGIONS.length - was), to: orderPlace(REGIONS.length - is) }
        ]
    })
}

function registered<K, N extends SVGElement>(nodes: Map<K, N>, key: K): Attachment<N> {
    return (node) => {
        nodes.set(key, node)
        return () => {
            if (nodes.get(key) === node) nodes.delete(key)
        }
    }
}
