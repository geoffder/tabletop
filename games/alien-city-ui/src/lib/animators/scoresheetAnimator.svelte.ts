import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import type {
    HydratedAlienCityBoard,
    HydratedAlienCityGameState,
    SideScore
} from '@tabletop/alien-city'
import type { AlienCityGameSession } from '$lib/model/session.svelte.js'
import { landingOf } from './boardAnimator.svelte.js'
import { endsGame, finalTally, TALLY_SLOT } from './finalTally.js'

type Step = TransitionStep<HydratedAlienCityGameState, AnimationContext>

// A builder's scoresheet. As a move lands on the board, the sheet turns to the city after it, a
// total it changes pops to its new value and the change rises off it, as the board's badges do;
// a step without an action shows the new sheet at once.
const POP = { scale: 1.25, up: 0.08, down: 0.16 }
const RISE_TIME = 0.6
const RISE_HEIGHT = 12
const RISE_FADE = 0.3

export class ScoresheetAnimator {
    // The score the card shows, and the city it is the score of, which change as the move lands.
    score: SideScore = $derived.by(() => this.session.gameState.scoreOf(this.playerId()))
    board: HydratedAlienCityBoard = $derived.by(() => this.session.gameState.board)
    // The change rising off the total.
    change: number | undefined = $state(undefined)
    // As the finished city is counted: the total so far, and the row just counted.
    counted: number | undefined = $state(undefined)
    counting: string | undefined = $state(undefined)

    private totalNode: HTMLElement | undefined
    private changeNode: HTMLElement | undefined
    private timeline: gsap.core.Timeline | undefined
    private readonly listener = (step: Step) => this.present(step)

    constructor(
        private readonly session: AlienCityGameSession,
        private readonly playerId: () => string
    ) {}

    readonly attach: Attachment = () => {
        this.session.addGameStateChangeListener(this.listener)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.timeline?.kill()
            this.timeline = undefined
        }
    }

    readonly totalAt: Attachment<HTMLElement> = (node) => {
        this.totalNode = node
        return () => {
            if (this.totalNode === node) this.totalNode = undefined
        }
    }

    readonly changeAt: Attachment<HTMLElement> = (node) => {
        this.changeNode = node
        return () => {
            if (this.changeNode === node) this.changeNode = undefined
        }
    }

    private async present({ from, to, action, animationContext }: Step) {
        if (from === undefined || action === undefined || prefersReducedMotion.current) return
        const before = from.scoreOf(this.playerId())
        const after = to.scoreOf(this.playerId())
        const final = endsGame(from, to)
        if (before.total === after.total && !final) return
        this.score = before
        this.board = from.board
        this.change = final ? undefined : after.total - before.total
        await tick()
        const landing = landingOf(from, to)
        const timeline = gsap.timeline()
        animationContext.actionTimeline.add(timeline, 0)
        this.timeline = timeline
        timeline.call(
            () => {
                this.score = after
                this.board = to.board
            },
            [],
            landing
        )
        const total = this.totalNode
        if (final) this.tally(to, total, animationContext)
        else if (total !== undefined) {
            timeline.to(total, { scale: POP.scale, duration: POP.up, ease: 'power2.out' }, landing)
            timeline.to(
                total,
                { scale: 1, duration: POP.down, ease: 'power2.in' },
                landing + POP.up
            )
        }
        const change = this.changeNode
        if (change !== undefined) {
            timeline.fromTo(
                change,
                { opacity: 0, y: 0 },
                { opacity: 1, duration: 0.08, ease: 'none', immediateRender: true },
                landing
            )
            timeline.to(
                change,
                { y: -RISE_HEIGHT, duration: RISE_TIME, ease: 'power1.out' },
                landing
            )
            timeline.to(
                change,
                { opacity: 0, duration: RISE_FADE, ease: 'power1.in' },
                landing + RISE_TIME - RISE_FADE
            )
        }
        animationContext.afterAnimations(() => {
            if (this.timeline === timeline) this.timeline = undefined
            if (total !== undefined) gsap.set(total, { clearProps: 'transform' })
            this.change = undefined
            this.counted = undefined
            this.counting = undefined
            this.score = to.scoreOf(this.playerId())
            this.board = to.board
        })
    }

    // The finished city counted after the last build's motion: from nothing, each of this
    // builder's rows lit in turn as its points are added.
    private tally(
        to: HydratedAlienCityGameState,
        total: HTMLElement | undefined,
        animationContext: AnimationContext
    ) {
        const side = to.sideOf(this.playerId())
        const entries = finalTally(to).filter((entry) => entry.side === side)
        const timeline = animationContext.finalTimeline
        timeline.call(
            () => {
                this.counted = 0
            },
            [],
            0
        )
        let sum = 0
        for (const entry of entries) {
            sum += entry.points
            const counted = sum
            timeline.call(
                () => {
                    this.counted = counted
                    this.counting = entry.key
                },
                [],
                entry.at
            )
            if (total !== undefined) {
                timeline.to(
                    total,
                    { scale: POP.scale, duration: POP.up, ease: 'power2.out' },
                    entry.at
                )
                timeline.to(
                    total,
                    { scale: 1, duration: POP.down, ease: 'power2.in' },
                    entry.at + POP.up
                )
            }
        }
        const last = entries.at(-1)
        if (last !== undefined) {
            timeline.call(
                () => {
                    this.counting = undefined
                },
                [],
                last.at + TALLY_SLOT
            )
        }
    }
}
