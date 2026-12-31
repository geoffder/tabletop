import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { cubicInOut } from 'svelte/easing'
import { prefersReducedMotion } from 'svelte/motion'
import type { TransitionConfig } from 'svelte/transition'
import { gsap } from 'gsap'
import type { GameAction } from '@tabletop/common'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import {
    type CardId,
    type Emblem,
    emblemOf,
    type HydratedAlexandrosGameState,
    isDrawCard,
    isMarch,
    isTakeCard,
    type Market
} from '@tabletop/alexandros'
import { inHandOrder } from '$lib/board/fan.js'
import type { AlexandrosGameSession } from '$lib/model/session.svelte.js'
import { type CardSpot, flightAt, poseAt, spotOf, turnedOver } from './cardFlight.js'

type Step = TransitionStep<HydratedAlexandrosGameState, AnimationContext>

// Where a card lands: at its place in the hand or beside the deck, or nowhere, fading as it rises
// off the dock.
type Landing = { hand: CardId } | { place: number } | undefined

// A card on its way between the deck, the cards face up beside it, the prompt and a hand.
export type Flier = {
    key: number
    emblem?: Emblem
    from: CardSpot
    landing: Landing
    // Leaves with its back up and turns over on its way.
    turnsOver: boolean
    // Comes from a hand that is not on the table, fading in.
    appears: boolean
    at: number
}

const FLIGHT = 0.44
const CHOOSING = 320
const FADE = 0.18
const AWAY = 96

// Cards moving across the dock. A card chosen lifts out of the hand, or from beside the deck, and
// lies next to the prompt until it is played or put back. One another player takes or plays rises
// off the dock, since their hand is not on the table.
export class DockAnimator {
    market: Market = $derived.by(() => this.session.gameState.market)
    // As a step plays, the hand it leads to, its new cards hidden until they land.
    hand: readonly CardId[] = $derived.by(() => inHandOrder(this.session.hand ?? []))
    fliers: readonly Flier[] = $derived.by(() => {
        void this.session.gameState
        return []
    })
    private arriving: ReadonlySet<CardId> = $derived.by(() => this.none())
    // Cards put back, on their way home.
    private homing: ReadonlySet<CardId> = $derived.by(() => this.none())
    // The card beside the prompt has been played, and one of the fliers shows it.
    private played: boolean = $derived.by(() => {
        void this.session.gameState
        return false
    })

    inPlay: CardId | undefined = $derived.by(() =>
        this.played ? undefined : this.session.cardInPlay
    )

    private root: HTMLElement | undefined
    private deck: HTMLElement | undefined
    private playPlace: HTMLElement | undefined
    private readonly places = new Map<number, HTMLElement>()
    private readonly held = new Map<CardId, HTMLElement>()
    private readonly flierNodes = new Map<number, HTMLElement>()
    private readonly leaving = new WeakSet<HTMLElement>()
    private timeline: gsap.core.Timeline | undefined
    private count = 0
    private readonly listener = (step: Step) => this.present(step)

    constructor(private readonly session: AlexandrosGameSession) {}

    private none(): ReadonlySet<CardId> {
        void this.session.gameState
        return new Set()
    }

    // Whether a card's place is empty for now: it lies beside the prompt or is on its way.
    isAway(cardId: CardId): boolean {
        return (
            this.session.cardInPlay === cardId ||
            this.arriving.has(cardId) ||
            this.homing.has(cardId)
        )
    }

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

    // Where a card chosen lies, beside the prompt.
    readonly playAt: Attachment<HTMLElement> = (node) => {
        this.playPlace = node
        return () => {
            if (this.playPlace === node) this.playPlace = undefined
        }
    }

    placeAt(place: number): Attachment<HTMLElement> {
        return registered(this.places, place)
    }

    cardAt(cardId: CardId): Attachment<HTMLElement> {
        return registered(this.held, cardId)
    }

    flierAt(key: number): Attachment<HTMLElement> {
        return registered(this.flierNodes, key)
    }

    // Choosing a card changes no game state, so its flight is a transition of its own element.
    readonly fromHome = (node: HTMLElement, cardId: CardId): TransitionConfig => {
        this.leaving.delete(node)
        this.homing = without(this.homing, cardId)
        const [rest, home] = [this.playSpot(), this.homeOf(cardId)]
        if (rest === undefined || home === undefined || prefersReducedMotion.current) {
            return { duration: 0 }
        }
        return {
            duration: CHOOSING,
            easing: cubicInOut,
            tick: (t) => {
                if (this.leaving.has(node)) return
                node.style.transform = t === 1 ? '' : poseAt(rest, flightAt(home, rest, t))
            }
        }
    }

    readonly toHome = (node: HTMLElement, cardId: CardId): TransitionConfig => {
        const [rest, home] = [this.playSpot(), this.homeOf(cardId)]
        if (
            this.root === undefined ||
            rest === undefined ||
            home === undefined ||
            !this.session.acting ||
            this.session.updatingVisibleState ||
            prefersReducedMotion.current
        ) {
            return { duration: 0 }
        }
        const from = spotOf(node, this.root)
        this.leaving.add(node)
        this.homing = new Set([...this.homing, cardId])
        return {
            duration: CHOOSING,
            easing: cubicInOut,
            tick: (t) => {
                node.style.transform = poseAt(rest, flightAt(from, home, 1 - t))
                if (t === 0) this.homing = without(this.homing, cardId)
            }
        }
    }

    private stop() {
        this.timeline?.kill()
        this.timeline = undefined
        this.market = this.session.gameState.market
        this.hand = inHandOrder(this.session.hand ?? [])
        this.fliers = []
        this.arriving = new Set()
        this.homing = new Set()
        this.played = false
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
        const [held, holds] = [this.handIn(from), this.handIn(to)]
        const gained = holds.filter((cardId) => !held.includes(cardId))
        const fliers = this.fliersOf(from, to, action, held, holds)
        if (fliers.length === 0) return

        this.fliers = fliers
        this.arriving = new Set(gained)
        this.hand = holds
        this.played = true
        this.market = from.market.map((cardId, place) =>
            cardId !== to.market[place] ? null : cardId
        )
        const timeline = gsap.timeline()
        this.timeline = timeline
        await tick()
        if (this.timeline !== timeline) return
        for (const flier of fliers) this.fly(timeline, flier, to)
        animationContext.actionTimeline.add(timeline, 0)
        animationContext.afterAnimations(() => {
            if (this.timeline !== timeline) return
            this.timeline = undefined
            if (this.session.gameState !== shown) return
            this.market = to.market
            this.arriving = new Set()
            this.fliers = []
        })
    }

    private fly(timeline: gsap.core.Timeline, flier: Flier, to: HydratedAlexandrosGameState) {
        const node = this.flierNodes.get(flier.key)
        if (node === undefined || this.root === undefined) return
        const { from, landing, at } = flier
        // Fliers wait in the corner of the dock.
        const rest = { x: node.offsetWidth / 2, y: node.offsetHeight / 2, width: node.offsetWidth }
        const end = this.landingSpot(landing) ?? { ...from, y: from.y - AWAY, turn: 0 }
        const way = { t: 0 }
        const show = () => {
            const over = flier.turnsOver ? turnedOver(way.t) : 1
            node.classList.toggle('face-down', over < 0)
            node.style.transform = poseAt({ ...rest, turn: 0 }, flightAt(from, end, way.t), over)
        }
        show()
        if (at > 0 || flier.appears) node.style.opacity = '0'
        if (flier.appears) timeline.to(node, { opacity: 1, duration: FADE, ease: 'none' }, at)
        else if (at > 0) timeline.set(node, { opacity: 1 }, at)
        timeline.to(way, { t: 1, duration: FLIGHT, ease: 'power2.inOut', onUpdate: show }, at)
        if (landing === undefined) {
            timeline.to(node, { opacity: 0, duration: FADE, ease: 'none' }, at + FLIGHT - FADE)
            return
        }
        timeline.call(
            () => {
                if ('hand' in landing) this.arriving = without(this.arriving, landing.hand)
                else {
                    this.market = this.market.map((cardId, place) =>
                        place === landing.place ? (to.market[place] ?? null) : cardId
                    )
                }
                this.fliers = this.fliers.filter(({ key }) => key !== flier.key)
            },
            undefined,
            at + FLIGHT
        )
    }

    private fliersOf(
        from: HydratedAlexandrosGameState,
        to: HydratedAlexandrosGameState,
        action: GameAction,
        held: readonly CardId[],
        holds: readonly CardId[]
    ): Flier[] {
        const mine =
            this.session.hand !== undefined && action.playerId === this.session.myPlayer?.id
        const fliers: Flier[] = []
        const add = (
            from: CardSpot | undefined,
            card: Partial<Pick<Flier, 'emblem' | 'landing' | 'turnsOver' | 'appears' | 'at'>>
        ) => {
            if (from === undefined) return
            this.count += 1
            fliers.push({
                landing: undefined,
                turnsOver: false,
                appears: false,
                at: fliers.length * 0.05,
                ...card,
                key: this.count,
                from
            })
        }
        const lying = (cardId: CardId) =>
            this.session.cardInPlay === cardId ? this.playSpot() : this.homeOf(cardId)

        for (const cardId of held) {
            if (!holds.includes(cardId)) add(lying(cardId), { emblem: emblemOf(cardId) })
        }
        for (const cardId of holds) {
            if (held.includes(cardId)) continue
            const card = { emblem: emblemOf(cardId), landing: { hand: cardId } }
            if (from.isFaceUp(cardId)) add(lying(cardId), card)
            else if (mine && isDrawCard(action)) add(this.deckSpot(), { ...card, turnsOver: true })
            else add(this.aboveHand(), { ...card, appears: true })
        }
        if (!mine) {
            if (isDrawCard(action)) add(this.deckSpot(), {})
            else if ((isTakeCard(action) || isMarch(action)) && from.isFaceUp(action.cardId)) {
                add(this.homeOf(action.cardId), { emblem: emblemOf(action.cardId) })
            }
        }
        const at = fliers.length > 0 ? FLIGHT * 0.6 : 0
        to.market.forEach((cardId, place) => {
            if (cardId === null || cardId === from.market[place]) return
            add(this.deckSpot(), {
                emblem: emblemOf(cardId),
                landing: { place },
                turnsOver: true,
                at
            })
        })
        return fliers
    }

    // The viewer's hand in a state, in the order it is held; empty where they may not see it.
    private handIn(state: HydratedAlexandrosGameState): CardId[] {
        const id = this.session.myPlayer?.id
        if (id === undefined || this.session.hand === undefined) return []
        return inHandOrder(state.findPlayerState(id)?.hand ?? [])
    }

    private landingSpot(landing: Landing): CardSpot | undefined {
        if (landing === undefined) return undefined
        return 'hand' in landing
            ? this.homeOf(landing.hand)
            : this.spot(this.places.get(landing.place))
    }

    // A card's own place, in the hand or beside the deck.
    private homeOf(cardId: CardId): CardSpot | undefined {
        const node = this.held.get(cardId)
        if (node === undefined) {
            return this.spot(this.places.get(this.session.gameState.market.indexOf(cardId)))
        }
        const face = node.querySelector<HTMLElement>('.face')
        return this.root && face ? spotOf(face, this.root, node) : undefined
    }

    private deckSpot(): CardSpot | undefined {
        return this.spot(this.deck)
    }

    private playSpot(): CardSpot | undefined {
        return this.spot(this.playPlace)
    }

    private aboveHand(): CardSpot | undefined {
        const deck = this.deckSpot()
        if (deck === undefined || this.root === undefined) return undefined
        return { ...deck, x: this.root.offsetWidth - deck.width * 2, y: -deck.width / 2 }
    }

    private spot(node: HTMLElement | undefined): CardSpot | undefined {
        return node && this.root ? spotOf(node, this.root) : undefined
    }
}

function without(cards: ReadonlySet<CardId>, cardId: CardId): ReadonlySet<CardId> {
    return new Set([...cards].filter((card) => card !== cardId))
}

function registered<K>(nodes: Map<K, HTMLElement>, key: K): Attachment<HTMLElement> {
    return (node) => {
        nodes.set(key, node)
        return () => {
            if (nodes.get(key) === node) nodes.delete(key)
        }
    }
}
