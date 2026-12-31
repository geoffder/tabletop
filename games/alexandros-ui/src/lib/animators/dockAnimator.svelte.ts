import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type { GameAction } from '@tabletop/common'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import {
    type CardId,
    type Emblem,
    emblemOf,
    type HydratedAlexandrosGameState,
    isDrawCard,
    isLevyTaxes,
    isMarch,
    isOccupy,
    isTakeCard,
    type Market
} from '@tabletop/alexandros'
import type { AlexandrosGameSession } from '$lib/model/session.svelte.js'

type Step = TransitionStep<HydratedAlexandrosGameState, AnimationContext>
type Place = { left: number; top: number }

// A card on its way between the deck, its place beside the map and a hand.
export type Flier = { key: number; emblem?: Emblem; from: Place; to: Place; leaves: boolean }

const FLIGHT = 0.42
const TURN_UP = 0.24

// Cards moving across the dock. A card another player takes or plays rises off it, since their hand
// is not on the table.
export class DockAnimator {
    market: Market = $derived.by(() => this.session.gameState.market)
    fliers: readonly Flier[] = $derived.by(() => {
        void this.session.gameState
        return []
    })

    // Cards of the hand on their way out of it.
    leaving: ReadonlySet<CardId> = $derived.by(() => {
        void this.session.gameState
        return new Set()
    })

    private root: HTMLElement | undefined
    private deck: HTMLElement | undefined
    private readonly places = new Map<number, HTMLElement>()
    private readonly piles = new Map<Emblem, HTMLElement>()
    private readonly flierNodes = new Map<number, HTMLElement>()
    private timeline: gsap.core.Timeline | undefined
    private count = 0
    private readonly listener = (step: Step) => this.present(step)

    constructor(private readonly session: AlexandrosGameSession) {}

    readonly attach: Attachment<HTMLElement> = (node) => {
        const interrupter = { abandon: () => this.stop() }
        this.root = node
        this.session.addGameStateChangeListener(this.listener)
        this.session.interrupters.add(interrupter)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.session.interrupters.delete(interrupter)
            this.stop()
            this.root = undefined
        }
    }

    readonly deckAt: Attachment<HTMLElement> = (node) => {
        this.deck = node
        return () => {
            if (this.deck === node) this.deck = undefined
        }
    }

    placeAt(place: number): Attachment<HTMLElement> {
        return registered(this.places, place)
    }

    pileAt(emblem: Emblem): Attachment<HTMLElement> {
        return registered(this.piles, emblem)
    }

    flierAt(key: number): Attachment<HTMLElement> {
        return registered(this.flierNodes, key)
    }

    private stop() {
        this.timeline?.kill()
        this.timeline = undefined
        this.market = this.session.gameState.market
        this.fliers = []
        this.leaving = new Set()
        for (const place of this.places.values())
            gsap.set(place, { clearProps: 'transform,opacity' })
    }

    // A step without an action shows the cards it leads to at once.
    private async present({ kind, from, to, action, animationContext }: Step) {
        if (
            from === undefined ||
            action === undefined ||
            kind === 'reconciliation' ||
            kind === 'edit' ||
            prefersReducedMotion.current ||
            this.root === undefined
        ) {
            return
        }
        const shown = this.session.gameState
        const fliers = this.flightsOf(from, action)
        const turnedUp = to.market.flatMap((cardId, place) =>
            cardId !== null && cardId !== from.market[place] ? [place] : []
        )
        if (fliers.length === 0 && turnedUp.length === 0) return
        this.fliers = fliers
        this.leaving = this.playedBy(action)
        this.market = from.market.map((cardId, place) =>
            cardId !== null && cardId !== to.market[place] ? null : cardId
        )
        const timeline = gsap.timeline()
        this.timeline = timeline
        await tick()
        if (this.timeline !== timeline) return
        for (const [index, flier] of fliers.entries()) {
            const node = this.flierNodes.get(flier.key)
            if (node === undefined) continue
            const at = index * 0.05
            timeline.to(
                node,
                {
                    x: flier.to.left - flier.from.left,
                    y: flier.to.top - flier.from.top,
                    duration: FLIGHT,
                    ease: 'power2.inOut'
                },
                at
            )
            if (flier.leaves) {
                timeline.to(node, { opacity: 0, duration: 0.16, ease: 'none' }, at + FLIGHT - 0.16)
            }
        }
        const then = fliers.length > 0 ? FLIGHT * 0.7 : 0
        if (turnedUp.length > 0) {
            timeline.call(() => (this.market = to.market), undefined, then)
            for (const place of turnedUp) {
                const node = this.places.get(place)
                if (node === undefined) continue
                timeline.fromTo(
                    node,
                    { scaleX: 0 },
                    { scaleX: 1, duration: TURN_UP, ease: 'power2.out' },
                    then
                )
            }
        }
        animationContext.actionTimeline.add(timeline, 0)
        animationContext.afterAnimations(() => {
            if (this.timeline !== timeline) return
            this.timeline = undefined
            for (const place of turnedUp) {
                const node = this.places.get(place)
                if (node) gsap.set(node, { clearProps: 'transform' })
            }
            if (this.session.gameState === shown) this.market = to.market
        })
    }

    private flightsOf(from: HydratedAlexandrosGameState, action: GameAction): Flier[] {
        const mine = action.playerId !== undefined && action.playerId === this.session.myPlayer?.id
        const hand = this.session.hand !== undefined && mine
        const taken = (cardId: CardId) => {
            const start = this.placeOf(this.places.get(from.market.indexOf(cardId)))
            return this.flier(start, hand ? this.pileOf(cardId) : undefined, emblemOf(cardId))
        }
        if (isMarch(action)) {
            if (from.isFaceUp(action.cardId)) return taken(action.cardId)
            return hand
                ? this.flier(this.pileOf(action.cardId), undefined, emblemOf(action.cardId))
                : []
        }
        if (isTakeCard(action)) return taken(action.cardId)
        if (isDrawCard(action)) {
            const drawn = action.metadata?.drawn
            const known = hand && drawn !== undefined
            return this.flier(
                this.placeOf(this.deck),
                known ? this.pileOf(drawn) : undefined,
                known ? emblemOf(drawn) : undefined
            )
        }
        if (!hand) return []
        return [...this.playedBy(action)].flatMap((cardId) =>
            this.flier(this.pileOf(cardId), undefined, emblemOf(cardId))
        )
    }

    private playedBy(action: GameAction): ReadonlySet<CardId> {
        if (isOccupy(action)) return new Set(action.cardIds)
        if (isLevyTaxes(action) || (isMarch(action) && action.metadata?.fromHand)) {
            return new Set([action.cardId])
        }
        return new Set()
    }

    private flier(from: Place | undefined, to: Place | undefined, emblem?: Emblem): Flier[] {
        if (from === undefined) return []
        const away = { left: from.left, top: from.top - 90 }
        this.count += 1
        return [
            {
                key: this.count,
                ...(emblem === undefined ? {} : { emblem }),
                from,
                to: to ?? away,
                leaves: to === undefined
            }
        ]
    }

    private pileOf(cardId: CardId): Place | undefined {
        return this.placeOf(this.piles.get(emblemOf(cardId)))
    }

    private placeOf(node: HTMLElement | undefined): Place | undefined {
        if (node === undefined || this.root === undefined) return undefined
        const root = this.root.getBoundingClientRect()
        const { left, top } = node.getBoundingClientRect()
        return { left: left - root.left, top: top - root.top }
    }
}

function registered<K>(nodes: Map<K, HTMLElement>, key: K): Attachment<HTMLElement> {
    return (node) => {
        nodes.set(key, node)
        return () => {
            if (nodes.get(key) === node) nodes.delete(key)
        }
    }
}
