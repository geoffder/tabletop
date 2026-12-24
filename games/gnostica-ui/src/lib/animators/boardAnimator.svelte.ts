import { tick } from 'svelte'
import { visualClientRect } from '@tabletop/frontend-components'
import { SvelteMap, SvelteSet } from 'svelte/reactivity'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type {
    AnimationContext,
    TransitionKind,
    TransitionStep
} from '@tabletop/frontend-components'
import type { GameAction, Point } from '@tabletop/common'
import {
    Facing,
    type HydratedGnosticaGameState,
    isUsePower,
    PowerKind,
    pieceSize,
    type Pyramid,
    PyramidSize,
    type Territory,
    type UsePower,
    UseKind
} from '@tabletop/gnostica'
import type { GnosticaGameSession } from '$lib/model/session.svelte.js'
import {
    cardBox,
    placeOnBoard,
    placePieces,
    pyramidColor,
    screenCentre,
    type PlacedPiece
} from '$lib/board/placement.js'
import { destinationOf } from '$lib/model/useChoices.js'
import { type SpotOf, TAROT_SHAPE } from './cardFlights.svelte.js'
import type { PyramidPose } from '$lib/board/pyramid.js'
import { plasticColor, PYRAMID_BASE, PYRAMID_HEIGHT } from '$lib/board/pyramid.js'
import { POWER_TINTS } from '$lib/board/icons.js'
import {
    type Charge,
    leadOf,
    type Outline,
    type PowerEffect,
    PowerEffects
} from './effects/powerEffects.svelte.js'
import { MAJOR_TINTS } from './effects/majorEffects.js'
import { paintPyramid } from './paintPyramid.js'
import { poseOf, setPose } from './svgPose.js'
import { TEMPO } from './tempo.js'
import { BoardFit } from '$lib/board/boardFit.js'

type Step = TransitionStep<HydratedGnosticaGameState, AnimationContext>

// A page load, a sync with the server or a switch of view shows the table as it is, unmoved.
export const ANIMATED_KINDS: ReadonlySet<TransitionKind> = new Set<TransitionKind>([
    'own-action',
    'other-action',
    'undo',
    'history',
    'exploration'
])

const MOVE = 0.42 * TEMPO
const DROP = 0.3 * TEMPO
const TURN = 0.5 * TEMPO
const FLY = 0.62 * TEMPO
const RESIZE = 0.46 * TEMPO
const SINK = 0.4 * TEMPO
const QUICK = 0.18
const LIFT = 48
// A card changed under pyramids: they rise, the card slides out from under them and the next
// slides in, and they drop back.
const HOVER = 34
const RISE = 0.22 * TEMPO
const UNDER = 0.26 * TEMPO
const LAND = 0.24 * TEMPO
const BOUNCE = 6
// A hop's clearance over the tallest pyramid it passes, and how much larger a pyramid draws for
// each of its own large heights it rises, nearer the viewer.
const HOP_MARGIN = 6
const HOP_GROW = 0.22

// Whether a flavour is a major arcana's own tint rather than a suit power's.
function isMajorTint(kind: string): kind is keyof typeof MAJOR_TINTS {
    return Object.hasOwn(MAJOR_TINTS, kind)
}

// A pyramid or card on its way off the board, drawn where it stood while it fades.
export type LeavingPiece = PlacedPiece
export type LeavingCard = { territory: Territory; at: Point }

// A territory card flying between the board and the hand, a pile or a colour's player card.
type CardFlight = {
    cardId: number
    territory: Territory
    from: SpotOf
    to: SpotOf
    arriving: boolean
    // Too small to show at its start, it fades in as it leaves.
    fadeIn: boolean
    // Leaving the hand shown, which the hand's own motion leaves to it.
    fromHand: boolean
}

// Moves the board from one state to the next: the incoming state is drawn at once, and each
// pyramid and card that moved slides from where it stood, a pyramid turned turns as it goes; new
// ones drop in, and those that left rise and fade from where they were.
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
    // Cards sliding onto their space under pyramids risen from it, drawn over the other cards
    // so none passes under a neighbour on its way.
    arrivingCards: LeavingCard[] = $derived.by(() => {
        void this.session.gameState
        return []
    })

    // Pyramids turning while a move plays, drawn live in the pose each starts from; the animator
    // paints every later frame straight onto their elements.
    readonly turning = new SvelteMap<number, PyramidPose>()

    // Pyramids hopping over others, drawn above every other pyramid until they land.
    readonly airborne = new SvelteSet<number>()

    // The board's fit, eased on this animator's timeline as a move grows or shrinks the board.
    readonly fit = new BoardFit(() => this.session.handMotion.boardSettled())

    // The flavour of the power a step used, played over the board as it moves.
    readonly effects = new PowerEffects()

    private readonly pieceNodes = new Map<number, SVGGElement>()
    private readonly cardNodes = new Map<number, SVGGElement>()
    private readonly leavingPieceNodes = new Map<number, SVGGElement>()
    private readonly leavingCardNodes = new Map<number, SVGGElement>()
    private readonly arrivingCardNodes = new Map<number, SVGGElement>()
    private readonly listener = (step: Step) => this.onGameStateChange(step)
    private running: gsap.core.Timeline | undefined
    private touched: SVGGElement[] = []
    private container: HTMLElement | undefined

    constructor(private readonly session: GnosticaGameSession) {}

    readonly attach: Attachment<HTMLElement> = (node) => {
        this.container = node
        this.session.addGameStateChangeListener(this.listener)
        return () => {
            this.container = undefined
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

    arrivingCard(cardId: number): Attachment<SVGGElement> {
        return (node) => this.register(this.arrivingCardNodes, cardId, node)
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
        const quick = action === undefined
        const animated =
            from !== undefined && ANIMATED_KINDS.has(kind) && !prefersReducedMotion.current
        if (!animated) return
        const layout = this.session.layout
        const view = this.session.view
        // As shown, before and after: the pyramids a change leaves on a space stay about where
        // they stood (board/placement.ts).
        const shown = { memory: this.session.layouts, learn: true }
        const before = new Map(
            placePieces(from, layout, view, shown).map((placed) => [placed.pyramid.id, placed])
        )
        const after = new Map(
            placePieces(to, layout, view, shown).map((placed) => [placed.pyramid.id, placed])
        )
        const cardAt = (territory: Territory) => screenCentre(layout, view, territory)
        const fromCards = new Map(from.board.territories.map((t) => [t.cardId, t]))
        const toCards = new Map(to.board.territories.map((t) => [t.cardId, t]))

        // The cards by the hand, where they show now, before anything changes.
        const hand = this.session.handMotion
        hand.look()
        // The board's new fit, if it brings one, eases on this move's timeline.
        this.fit.expect(to)
        this.shown = to
        this.leavingPieces = [...before.values()].filter((placed) => !after.has(placed.pyramid.id))
        // A pyramid grown, shrunk or replaced is exchanged for another on the same space: the
        // one that comes takes over from the one that goes, there, rather than each coming and
        // going on its own.
        const exchanged = new Map<number, PlacedPiece>()
        for (const placed of after.values()) {
            if (before.has(placed.pyramid.id)) continue
            const was = this.leavingPieces.find(
                (gone) =>
                    gone.pyramid.x === placed.pyramid.x &&
                    gone.pyramid.y === placed.pyramid.y &&
                    ![...exchanged.values()].includes(gone)
            )
            if (was) exchanged.set(placed.pyramid.id, was)
        }
        this.leavingCards = [...fromCards.values()]
            .filter((territory) => {
                const now = toCards.get(territory.cardId)
                return now === undefined
            })
            .map((territory) => ({ territory, at: cardAt(territory) }))
        const flights = quick ? [] : this.planFlights(from, to, fromCards, toCards)
        const fromActions = hand.shown?.actions ?? this.session.actions
        const reached = actionsReaching(from, to, fromActions, action)
        // An Undo that stages the card again shows it out of the hand all along
        const handTo = this.session.handTarget(kind, to, reached)
        const toActions = handTo.actions
        const handFlights = hand.prepare({
            from,
            fromActions,
            to: handTo.state,
            toActions,
            action,
            quick,
            factionId: this.session.shownHandFaction?.id,
            boardFlown: new Set(flights.filter((flight) => flight.fromHand).map((f) => f.cardId))
        })
        hand.show(handTo)
        this.session.cardFlights.flying = [
            ...flights.map(({ cardId }) => ({
                key: String(cardId),
                cardId,
                shape: TAROT_SHAPE
            })),
            ...handFlights
        ]
        // Pyramids standing on a space whose card flies off or on, as they were: they rise off it
        // while it changes.
        const changing = new Set(flights.map(({ territory }) => spaceKeyOf(territory)))
        const hovering = new Map<string, { placed: PlacedPiece; was: PlacedPiece }[]>()
        for (const placed of after.values()) {
            const was = before.get(placed.pyramid.id)
            const key = spaceKeyOf(placed.pyramid)
            if (!was || !changing.has(key) || !samePiece(was.pyramid, placed.pyramid)) continue
            hovering.set(key, [...(hovering.get(key) ?? []), { placed, was }])
        }
        this.arrivingCards = flights
            .filter((flight) => flight.arriving && hovering.has(spaceKeyOf(flight.territory)))
            .map(({ territory }) => ({ territory, at: cardAt(territory) }))
        // The Chariot's two rods moving one pyramid: where the first leaves it, so it goes there
        // and on, turning there if it was turned, rather than straight to where it ends.
        const stop = quick || !isUsePower(action) ? undefined : this.stopOf(action, from)
        const turned = [...after.values()].flatMap((placed) => {
            const was = before.get(placed.pyramid.id) ?? exchanged.get(placed.pyramid.id)
            if (!was || was.pyramid.facing === placed.pyramid.facing) return []
            return [{ placed, from: was.pose }]
        })
        const power =
            quick || !isUsePower(action)
                ? undefined
                : this.effectOf(action, from, to, before, after, stop?.at)
        if (power) this.effects.show(power.effect, this.session.view)
        const hops = this.planHops(before, after, stop?.pyramid.id)
        for (const pieceId of hops.keys()) this.airborne.add(pieceId)
        const legs = stop && this.legsVia(stop, before, after)
        if (legs && legs.peaks.some((peak) => peak > 0)) this.airborne.add(stop.pyramid.id)
        if (!quick) {
            for (const { placed, from } of turned) {
                if (from.kind === 'turning' || placed.pose.kind === 'turning') continue
                this.turning.set(placed.pyramid.id, {
                    kind: 'turning',
                    from,
                    to: placed.pose,
                    t: 0
                })
            }
            // Turned at the stop and back again is turned all the same, and drawn live.
            const was = stop && before.get(stop.pyramid.id)
            const ends = stop && after.get(stop.pyramid.id)
            if (
                stop &&
                was &&
                ends &&
                !this.turning.has(stop.pyramid.id) &&
                was.pose.kind !== 'turning' &&
                ends.pose.kind !== 'turning' &&
                stop.pyramid.facing !== was.pyramid.facing
            ) {
                this.turning.set(stop.pyramid.id, {
                    kind: 'turning',
                    from: was.pose,
                    to: ends.pose,
                    t: 0
                })
            }
        }
        await tick()

        const timeline = gsap.timeline()
        const move = quick ? QUICK : MOVE
        const drop = quick ? QUICK : DROP

        const hovered = new Set(
            [...hovering.values()].flatMap((pieces) =>
                pieces.map(({ placed }) => placed.pyramid.id)
            )
        )
        for (const [pieceId, placed] of after) {
            const node = this.pieceNodes.get(pieceId)
            if (!node || hovered.has(pieceId)) continue
            const was = before.get(pieceId)
            if (was) {
                const dx = was.at.x - placed.at.x
                const dy = was.at.y - placed.at.y
                const moved = dx !== 0 || dy !== 0
                const peak = hops.get(pieceId)
                const turn = this.turning.get(pieceId)
                if (legs && stop && pieceId === stop.pyramid.id) {
                    this.twoLegs(timeline, node, was, stop, placed, legs.peaks, turn, move)
                    continue
                }
                if (peak !== undefined) this.hop(timeline, node, pieceId, dx, dy, peak, move, quick)
                else if (moved) this.slide(timeline, node, dx, dy, move)
                if (turn) {
                    this.turn(timeline, placed, turn, moved ? move : TURN)
                } else if (!moved && !samePiece(was.pyramid, placed.pyramid)) {
                    this.pop(timeline, node, quick)
                }
            } else if (exchanged.has(pieceId)) {
                const gone = exchanged.get(pieceId)!
                const goneNode = this.leavingPieceNodes.get(gone.pyramid.id)
                const turn = this.turning.get(pieceId)
                if (turn) this.turn(timeline, placed, turn, TURN)
                this.exchange(timeline, node, goneNode, gone, placed, quick, move)
            } else {
                this.dropIn(timeline, node, drop, quick ? 0 : move * 0.4, !quick)
            }
        }
        const replaced = new Set([...exchanged.values()].map((gone) => gone.pyramid.id))
        const shattered = power?.shattered
        for (const leaving of this.leavingPieces) {
            if (replaced.has(leaving.pyramid.id)) continue
            const node = this.leavingPieceNodes.get(leaving.pyramid.id)
            if (!node) continue
            if (leaving.pyramid.id === shattered) {
                // Broken by the blow: its shards take its place as the blade lands.
                this.touched.push(node)
                timeline.set(node, { opacity: 0 }, 0)
            } else this.sinkOut(timeline, node, quick ? QUICK : SINK)
        }
        const landings = new Map<number, number>()
        // When each card flying off the board to the discard pile lands there.
        const toPile = new Map<number, number>()
        const flown = this.flyCards(timeline, flights, hovering, landings, toPile)
        hand.play(timeline, toPile, (cardId) => {
            const territory = fromCards.get(cardId)
            return territory ? this.boardSpot(territory) : undefined
        })
        for (const [cardId, territory] of toCards) {
            const node = this.cardNodes.get(cardId)
            if (!node || flown.has(cardId)) continue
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
            if (flown.has(leaving.territory.cardId)) continue
            const node = this.leavingCardNodes.get(leaving.territory.cardId)
            if (node) this.liftOut(timeline, node, drop)
        }

        // A sword's blade flies before the blow lands, and the Hierophant's beam comes down
        // before the pyramid is replaced; every other power's flavour plays as its piece or card
        // moves.
        const whole = gsap.timeline()
        this.fit.play(whole, 0, move)
        whole.add(timeline, leadOf(power?.effect))
        if (power) {
            const effect = power.effect
            if (effect && (effect.kind === 'splash' || effect.kind === 'glint')) {
                if (power.landing !== undefined) effect.when = landings.get(power.landing) ?? FLY
                else if (effect.kind === 'splash') effect.when = move * 0.4 + drop
            }
            this.effects.play(whole, effect, power.charges, this.session.view)
        }
        this.running = whole
        animationContext.actionTimeline.add(whole, 0)
        animationContext.afterAnimations(() => this.settle())
    }

    // Territory cards that come from the hand, a pile or a colour's hand not shown fly onto their
    // space; those that leave for the discard pile fly to it.
    private planFlights(
        from: HydratedGnosticaGameState,
        to: HydratedGnosticaGameState,
        fromCards: Map<number, Territory>,
        toCards: Map<number, Territory>
    ): CardFlight[] {
        const places = this.session.cardFlights
        const flights: CardFlight[] = []
        for (const [cardId, territory] of fromCards) {
            if (toCards.has(cardId) || !to.discard.includes(cardId)) continue
            const pile = places.discardPileSpot()
            if (!pile) continue
            flights.push({
                cardId,
                territory,
                from: this.boardSpot(territory),
                to: pile,
                arriving: false,
                fadeIn: true,
                fromHand: false
            })
        }
        for (const [cardId, territory] of toCards) {
            if (fromCards.has(cardId)) continue
            const seen = this.session.handMotion.spotBefore(cardId)
            const hand: SpotOf | undefined = seen ? () => seen : undefined
            const discarded = from.discard.includes(cardId) ? places.discardPileSpot() : undefined
            const drawn =
                to.deck.remaining < from.deck.remaining ? places.drawPileSpot() : undefined
            const actor = from.turn?.factionId
            const panel = actor === undefined ? undefined : places.factionSpot(actor)
            const start = hand ?? discarded ?? drawn ?? panel
            if (!start) continue
            flights.push({
                cardId,
                territory,
                from: start,
                to: this.boardSpot(territory),
                arriving: true,
                fadeIn: start === panel,
                fromHand: start === hand
            })
        }
        return flights
    }

    private flyCards(
        timeline: gsap.core.Timeline,
        flights: CardFlight[],
        hovering: Map<string, { placed: PlacedPiece; was: PlacedPiece }[]>,
        landings: Map<number, number>,
        toPile: Map<number, number>
    ): Set<number> {
        const flown = new Set<number>()
        const places = this.session.cardFlights
        const leaving = flights.some((flight) => !flight.arriving)
        const fade = FLY * 0.2
        for (const [key, pieces] of hovering) {
            const here = flights.filter((flight) => spaceKeyOf(flight.territory) === key)
            this.changeUnder(timeline, here, pieces, flown, landings, toPile)
        }
        for (const flight of flights) {
            if (hovering.has(spaceKeyOf(flight.territory))) continue
            const at = flight.arriving && leaving ? 0.12 : 0
            const flyer = places.fly(timeline, String(flight.cardId), flight.from, flight.to, {
                at,
                time: FLY,
                fadeIn: flight.fadeIn
            })
            if (!flyer) continue
            flown.add(flight.cardId)
            if (flight.arriving) {
                landings.set(flight.cardId, at + FLY)
                const node = this.cardNodes.get(flight.cardId)
                if (node) {
                    this.touched.push(node)
                    gsap.set(node, { opacity: 0 })
                    timeline.to(node, { opacity: 1, duration: fade, ease: 'none' }, at + FLY - fade)
                }
                timeline.to(flyer, { opacity: 0, duration: fade, ease: 'none' }, at + FLY - fade)
            } else {
                const node = this.leavingCardNodes.get(flight.cardId)
                if (node) {
                    this.touched.push(node)
                    timeline.to(node, { opacity: 0, duration: fade, ease: 'none' }, at)
                }
                toPile.set(flight.cardId, at + FLY)
            }
        }
        return flown
    }

    // A card changed on a space with pyramids standing on it: they rise off it, the old card
    // slides out from under them towards where it goes before it flies there, the new one flies
    // in to beside the space and slides in under them, and they drop back onto it with a bounce,
    // moving to where they stand on the new card while they are up.
    private changeUnder(
        timeline: gsap.core.Timeline,
        flights: CardFlight[],
        pieces: { placed: PlacedPiece; was: PlacedPiece }[],
        flown: Set<number>,
        landings: Map<number, number>,
        toPile: Map<number, number>
    ) {
        const places = this.session.cardFlights
        const nodes = pieces.flatMap(({ placed, was }) => {
            const node = this.pieceNodes.get(placed.pyramid.id)
            return node ? [{ node, dx: was.at.x - placed.at.x, dy: was.at.y - placed.at.y }] : []
        })
        for (const { node, dx, dy } of nodes) {
            this.touched.push(node)
            setPose(node, { x: dx, y: dy })
            timeline.to(poseOf(node), { y: dy - HOVER, duration: RISE, ease: 'power2.out' }, 0)
        }
        let cursor = RISE * 0.7
        const old = flights.find((flight) => !flight.arriving)
        if (old) {
            const away = this.clearOf(old.territory, old.to)
            const node = this.leavingCardNodes.get(old.cardId)
            const leave = this.boardSpot(old.territory, away)
            const flyer = places.fly(timeline, String(old.cardId), leave, old.to, {
                at: cursor + UNDER,
                time: FLY
            })
            if (node && flyer) {
                flown.add(old.cardId)
                this.touched.push(node)
                // Sliding out, the part past the board's edge is the flying card's; it takes
                // the whole card over once clear.
                places.slideWithBoard(
                    timeline,
                    String(old.cardId),
                    this.boardSpot(old.territory),
                    leave,
                    () => this.boardShown(),
                    { at: cursor, time: UNDER, ease: 'power1.in' }
                )
                timeline.to(poseOf(node), { ...away, duration: UNDER, ease: 'power1.in' }, cursor)
                timeline.set(node, { opacity: 0 }, cursor + UNDER)
                toPile.set(old.cardId, cursor + UNDER + FLY)
                cursor += UNDER
            }
        }
        const next = flights.find((flight) => flight.arriving)
        if (next) {
            const start = old ? cursor - UNDER * 0.8 : cursor
            const beside = this.clearOf(next.territory, next.from)
            const land = this.boardSpot(next.territory, beside)
            const flyer = places.fly(timeline, String(next.cardId), next.from, land, {
                at: start,
                time: FLY,
                fadeIn: next.fadeIn
            })
            const node = this.arrivingCardNodes.get(next.cardId)
            const card = this.cardNodes.get(next.cardId)
            if (flyer && node && card) {
                flown.add(next.cardId)
                this.touched.push(node, card)
                gsap.set(card, { opacity: 0 })
                setPose(node, beside)
                gsap.set(node, { opacity: 0 })
                const landed = start + FLY
                // Landed, the board draws the part of it on the board, sliding in under the
                // pyramids, and the flying card the part past the board's edge.
                timeline.set(node, { opacity: 1 }, landed)
                places.slideWithBoard(
                    timeline,
                    String(next.cardId),
                    land,
                    this.boardSpot(next.territory),
                    () => this.boardShown(),
                    { at: landed, time: UNDER, ease: 'power2.out' }
                )
                timeline.set(flyer, { opacity: 0 }, landed + UNDER)
                timeline.to(
                    poseOf(node),
                    { x: 0, y: 0, duration: UNDER, ease: 'power2.out' },
                    landed
                )
                for (const { node: piece } of nodes) {
                    timeline.to(
                        poseOf(piece),
                        { x: 0, y: -HOVER, duration: UNDER, ease: 'power2.inOut' },
                        landed
                    )
                }
                cursor = landed + UNDER
                landings.set(next.cardId, cursor)
            }
        }
        for (const { node } of nodes) {
            timeline.to(poseOf(node), { x: 0, duration: LAND, ease: 'power2.inOut' }, cursor)
            this.land(timeline, node, cursor, LAND)
        }
    }

    // How far a card slides on the board, towards a spot it flies from or to, to be clear of
    // its own space.
    private clearOf(territory: Territory, towards: SpotOf): { x: number; y: number } {
        const here = this.boardSpot(territory)()
        const there = towards()
        const card = cardBox(this.session.layout, territory)
        let x = 0
        let y = 1
        if (here && there) {
            const length = Math.hypot(there.x - here.x, there.y - here.y)
            if (length > 0) {
                x = (there.x - here.x) / length
                y = (there.y - here.y) / length
            }
        }
        const turn = (card.turn * Math.PI) / 180
        const across =
            Math.abs(Math.cos(turn)) * card.width + Math.abs(Math.sin(turn)) * card.height
        const deep =
            (Math.abs(Math.sin(turn)) * card.width + Math.abs(Math.cos(turn)) * card.height) *
            this.session.view.tilt
        const distance = Math.abs(x) * across + Math.abs(y) * deep + 12
        return { x: x * distance, y: y * distance }
    }

    // The part of the screen the board shows anything in: the area it scrolls in.
    private boardShown(): DOMRect | undefined {
        const svg = this.container?.querySelector<SVGSVGElement>('svg.board')
        for (let node = svg?.parentElement; node; node = node.parentElement) {
            const { overflowX, overflowY } = getComputedStyle(node)
            if ([overflowX, overflowY].some((value) => value !== 'visible')) {
                return node.getBoundingClientRect()
            }
        }
        return undefined
    }

    // A pyramid dropping onto the board lands with a little bounce.
    private land(timeline: gsap.core.Timeline, node: SVGGElement, at: number, time: number) {
        const pose = poseOf(node)
        const hop = time * 0.3
        timeline.to(pose, { y: 0, duration: time, ease: 'power2.in' }, at)
        timeline.to(pose, { y: -BOUNCE, duration: hop, ease: 'power2.out' }, at + time)
        timeline.to(pose, { y: 0, duration: hop, ease: 'power2.in' }, at + time + hop)
        const small = hop * 0.6
        const after = at + time + 2 * hop
        timeline.to(pose, { y: -BOUNCE * 0.3, duration: small, ease: 'power2.out' }, after)
        timeline.to(pose, { y: 0, duration: small, ease: 'power2.in' }, after + small)
    }

    // Where a territory card shows on screen, as the board is fitted now, or off its space by an
    // offset in the board's units.
    // Where the board is drawn on screen: its top left corner, the board's own point there, and
    // screen pixels to each of its units.
    private boardFrame():
        { left: number; top: number; x: number; y: number; scale: number } | undefined {
        const svg = this.container?.querySelector<SVGSVGElement>('svg.board')
        const viewBox = svg?.viewBox.baseVal
        if (!svg || !viewBox || viewBox.width === 0) return undefined
        const box = visualClientRect(svg)
        return {
            left: box.left,
            top: box.top,
            x: viewBox.x,
            y: viewBox.y,
            scale: box.width / viewBox.width
        }
    }

    private boardSpot(territory: Territory, offset = { x: 0, y: 0 }): SpotOf {
        return () => {
            const frame = this.boardFrame()
            if (!frame) return undefined
            const scale = frame.scale
            const layout = this.session.layout
            const view = this.session.view
            const centre = screenCentre(layout, view, territory)
            const card = cardBox(layout, territory)
            return {
                x: frame.left + (centre.x + offset.x - frame.x) * scale,
                y: frame.top + (centre.y + offset.y - frame.y) * scale,
                width: card.width * scale,
                height: card.height * scale,
                turn: card.turn,
                squash: view.tilt
            }
        }
    }

    // The flavour a power's use plays on the board: where it strikes, trails, splashes or
    // glints, and the ring each minion that acts flashes. A card it lands is named, so the
    // flavour waits for its flight.
    private effectOf(
        action: UsePower,
        from: HydratedGnosticaGameState,
        to: HydratedGnosticaGameState,
        before: Map<number, PlacedPiece>,
        after: Map<number, PlacedPiece>,
        via?: Point
    ):
        | { effect?: PowerEffect; charges: Charge[]; shattered?: number; landing?: number }
        | undefined {
        const layout = this.session.layout
        const view = this.session.view
        const scale = layout.pieceScale
        const use = action.use
        const result = action.metadata
        const round = (placed: PlacedPiece): Outline => ({
            kind: 'round',
            reach: PYRAMID_BASE[pieceSize(placed.pyramid.id)] * scale * 0.62
        })
        const card = (territory: Territory): Outline => ({
            kind: 'card',
            ...cardBox(layout, territory)
        })
        // The middle of a pyramid's body on screen, where a blade leaves or strikes it.
        const body = (placed: PlacedPiece) => {
            const size = pieceSize(placed.pyramid.id)
            const lift =
                placed.pose.kind === 'ship' ? PYRAMID_BASE[size] * 0.3 : PYRAMID_HEIGHT[size] * 0.38
            return { x: placed.at.x, y: placed.at.y - lift * scale * view.rise }
        }
        const height = (placed: PlacedPiece) => bodyHeight(placed) * scale
        const territoryAt = (state: HydratedGnosticaGameState, x: number, y: number) =>
            state.board.territories.find((territory) => territory.x === x && territory.y === y)
        const centreOf = (space: { x: number; y: number }) => screenCentre(layout, view, space)
        const minions = 'minionIds' in use ? use.minionIds : 'minionId' in use ? [use.minionId] : []
        const chargesIn = (kind: PowerKind | keyof typeof MAJOR_TINTS) =>
            minions.flatMap((id) => {
                const placed = before.get(id)
                const color = isMajorTint(kind) ? MAJOR_TINTS[kind] : (POWER_TINTS[kind] ?? '#fff')
                return placed ? [{ at: placed.at, outline: round(placed), color }] : []
            })
        // A pyramid's tip on screen, where Judgement's call rises from.
        const tip = (placed: PlacedPiece) => ({
            x: placed.at.x,
            y: placed.at.y - height(placed) * view.rise
        })
        switch (use.kind) {
            case UseKind.AttackPyramid: {
                const target = before.get(use.pieceId)
                if (!target) return { charges: chargesIn(PowerKind.Sword) }
                const shatter =
                    result?.swapped === undefined &&
                    (result?.removed ?? []).some((pyramid) => pyramid.id === use.pieceId)
                const attackers = use.minionIds.flatMap((id) => {
                    const placed = before.get(id)
                    return placed && id !== use.pieceId ? [body(placed)] : []
                })
                return {
                    effect: {
                        kind: 'strike',
                        from: attackers,
                        to: body(target),
                        base: target.at,
                        outline: round(target),
                        piece: {
                            at: target.at,
                            color: target.color,
                            size: pieceSize(target.pyramid.id),
                            pose: target.pose,
                            scale,
                            shatter
                        }
                    },
                    charges: chargesIn(PowerKind.Sword),
                    ...(shatter ? { shattered: use.pieceId } : {})
                }
            }
            case UseKind.AttackTerritory: {
                const territory = territoryAt(from, use.x, use.y)
                if (!territory) return { charges: chargesIn(PowerKind.Sword) }
                const centre = centreOf(territory)
                return {
                    effect: {
                        kind: 'strike',
                        from: use.minionIds.flatMap((id) => {
                            const placed = before.get(id)
                            return placed ? [body(placed)] : []
                        }),
                        to: centre,
                        base: centre,
                        outline: card(territory)
                    },
                    charges: chargesIn(PowerKind.Sword)
                }
            }
            case UseKind.Move: {
                const start = before.get(use.pieceId)
                const end = after.get(use.pieceId)
                if (!start || !end) return { charges: chargesIn(PowerKind.Rod) }
                return {
                    effect: {
                        kind: 'trail',
                        from: start.at,
                        to: end.at,
                        ...(via ? { via } : {}),
                        width: PYRAMID_BASE[pieceSize(use.pieceId)] * scale,
                        time: MOVE,
                        lift: height(end) * 0.55
                    },
                    charges: [
                        ...use.legs.flatMap(({ minionId }) => {
                            const placed = before.get(minionId)
                            return placed && minionId !== use.pieceId
                                ? [
                                      {
                                          at: placed.at,
                                          outline: round(placed),
                                          color: POWER_TINTS[PowerKind.Rod] ?? '#fff'
                                      }
                                  ]
                                : []
                        }),
                        {
                            at: start.at,
                            outline: round(start),
                            color: POWER_TINTS[PowerKind.Rod] ?? '#fff'
                        }
                    ]
                }
            }
            case UseKind.PushTerritory: {
                const left = result?.from
                const went = result?.to
                const territory = went ? territoryAt(to, went.x, went.y) : undefined
                if (!left || !went || !territory) return { charges: chargesIn(PowerKind.Rod) }
                const box = cardBox(layout, territory)
                return {
                    effect: {
                        kind: 'trail',
                        from: centreOf(left),
                        to: centreOf(went),
                        width: Math.min(box.width, box.height) * 0.8,
                        time: MOVE,
                        lift: 14
                    },
                    charges: chargesIn(PowerKind.Rod)
                }
            }
            case UseKind.CreatePyramid: {
                const placed = result?.added === undefined ? undefined : after.get(result.added)
                if (!placed) return { charges: chargesIn(PowerKind.Cup) }
                return {
                    effect: {
                        kind: 'splash',
                        at: placed.at,
                        outline: round(placed),
                        height: height(placed),
                        when: 0
                    },
                    charges: chargesIn(PowerKind.Cup)
                }
            }
            case UseKind.CreateTerritory: {
                const territory = territoryAt(to, use.x, use.y)
                if (!territory) return { charges: chargesIn(PowerKind.Cup) }
                return {
                    effect: {
                        kind: 'splash',
                        at: centreOf(territory),
                        outline: card(territory),
                        height: 20,
                        when: FLY
                    },
                    charges: chargesIn(PowerKind.Cup),
                    landing: territory.cardId
                }
            }
            case UseKind.GrowPyramid: {
                const grown = result?.swapped?.to
                const placed = grown === undefined ? undefined : after.get(grown)
                if (!placed) return { charges: chargesIn(PowerKind.Disc) }
                return {
                    effect: {
                        kind: 'glint',
                        at: placed.at,
                        outline: round(placed),
                        height: height(placed),
                        when: 0
                    },
                    charges: chargesIn(PowerKind.Disc)
                }
            }
            case UseKind.GrowTerritory: {
                const territory = territoryAt(to, use.x, use.y)
                if (!territory) return { charges: chargesIn(PowerKind.Disc) }
                return {
                    effect: {
                        kind: 'glint',
                        at: centreOf(territory),
                        outline: card(territory),
                        height: 40,
                        when: FLY
                    },
                    charges: chargesIn(PowerKind.Disc),
                    landing: territory.cardId
                }
            }
            case UseKind.Orient: {
                const target = before.get(use.pieceId)
                const minion = before.get(use.minionId)
                const was = from.board.pyramid(use.pieceId)
                if (!target || !was) return undefined
                const devil = use.minionId !== use.pieceId
                return {
                    effect: {
                        kind: 'compel',
                        at: target.at,
                        outline: round(target),
                        cord:
                            devil && minion ? { from: body(minion), to: body(target) } : undefined,
                        clockwise: clockwise(was.facing, use.facing),
                        time: TURN
                    },
                    charges: devil ? chargesIn('devil') : []
                }
            }
            case UseKind.Replace: {
                const target = before.get(use.pieceId)
                if (!target) return { charges: chargesIn('hierophant') }
                return {
                    effect: {
                        kind: 'beam',
                        at: target.at,
                        outline: round(target),
                        height: height(target)
                    },
                    charges: chargesIn('hierophant')
                }
            }
            case UseKind.RelocatePyramid: {
                const was = before.get(use.pieceId)
                const now = after.get(use.pieceId)
                if (!was || !now) return { charges: chargesIn('hermit') }
                return {
                    effect: {
                        kind: 'lantern',
                        from: was.at,
                        to: now.at,
                        fromOutline: round(was),
                        toOutline: round(now),
                        time: MOVE
                    },
                    charges: chargesIn('hermit')
                }
            }
            case UseKind.RelocateTerritory: {
                const now = territoryAt(to, use.x, use.y)
                const was = now && from.board.territories.find((t) => t.cardId === now.cardId)
                if (!now || !was) return { charges: chargesIn('hermit') }
                return {
                    effect: {
                        kind: 'lantern',
                        from: centreOf(was),
                        to: centreOf(now),
                        fromOutline: card(was),
                        toOutline: card(now),
                        time: MOVE
                    },
                    charges: chargesIn('hermit')
                }
            }
            case UseKind.Trade: {
                const minion = before.get(use.minionId)
                const target = before.get(use.pieceId)
                if (!minion || !target) return { charges: chargesIn('trade') }
                const lit = (placed: PlacedPiece) =>
                    plasticColor(pyramidColor(from, placed.pyramid.id), 'lit')
                return {
                    effect: {
                        kind: 'swap',
                        a: body(minion),
                        b: body(target),
                        aOutline: round(minion),
                        aBase: minion.at,
                        bOutline: round(target),
                        bBase: target.at,
                        colors: [lit(minion), lit(target)]
                    },
                    charges: chargesIn('trade')
                }
            }
            case UseKind.Recall: {
                const minion = before.get(use.minionId)
                if (!minion) return undefined
                return {
                    effect: {
                        kind: 'call',
                        at: tip(minion),
                        outline: round(minion),
                        base: minion.at
                    },
                    charges: chargesIn('judgement')
                }
            }
            case UseKind.Copy: {
                const territory = territoryAt(from, use.x, use.y)
                if (!territory) return undefined
                return {
                    effect: { kind: 'echo', at: centreOf(territory), outline: card(territory) },
                    charges: []
                }
            }
        }
    }

    // A pyramid that would pass through others on its way hops over them instead: for each, the
    // height its base rises to at the top of the hop, in the board's units, enough to clear the
    // tallest it passes. One with a clear way slides along the table.
    private planHops(
        before: Map<number, PlacedPiece>,
        after: Map<number, PlacedPiece>,
        skip?: number
    ): Map<number, number> {
        const still = this.stillPieces(before, after)
        const hops = new Map<number, number>()
        for (const placed of after.values()) {
            const id = placed.pyramid.id
            const was = before.get(id)
            if (id === skip || !was || still.includes(placed)) continue
            const peak = this.peakOver(id, was.at, placed.at, still)
            if (peak > 0) hops.set(id, peak)
        }
        return hops
    }

    // The pyramids that stay where they stood.
    private stillPieces(
        before: Map<number, PlacedPiece>,
        after: Map<number, PlacedPiece>
    ): PlacedPiece[] {
        return [...after.values()].filter((placed) => {
            const was = before.get(placed.pyramid.id)
            return !was || (was.at.x === placed.at.x && was.at.y === placed.at.y)
        })
    }

    // How high a pyramid must rise going from `start` to `end` to clear the still pyramids in its
    // way: 0 where none is.
    private peakOver(id: number, start: Point, end: Point, still: PlacedPiece[]): number {
        const scale = this.session.layout.pieceScale
        const tilt = this.session.view.tilt
        // Measured on the table, the view's foreshortening of distances away undone.
        const way = { x: end.x - start.x, y: (end.y - start.y) / tilt }
        const length = way.x * way.x + way.y * way.y
        if (length === 0) return 0
        let peak = 0
        for (const other of still) {
            if (other.pyramid.id === id) continue
            const off = { x: other.at.x - start.x, y: (other.at.y - start.y) / tilt }
            const t = (off.x * way.x + off.y * way.y) / length
            // Those it leaves or joins on a space stand beside where it starts and ends.
            if (t <= 0.1 || t >= 0.9) continue
            const apart = Math.hypot(off.x - way.x * t, off.y - way.y * t)
            const reach =
                (PYRAMID_BASE[pieceSize(id)] + PYRAMID_BASE[pieceSize(other.pyramid.id)]) *
                scale *
                0.5
            if (apart >= reach) continue
            const clear = bodyHeight(other) * scale + HOP_MARGIN
            const at = Math.min(Math.max(t, 0.25), 0.75)
            peak = Math.max(peak, clear / (4 * at * (1 - at)))
        }
        return peak
    }

    // Where the Chariot's first rod leaves the pyramid it moves with both: placed as it would
    // stand there, turned as the first leg turns it.
    private stopOf(action: UsePower, from: HydratedGnosticaGameState): PlacedPiece | undefined {
        const use = action.use
        if (use.kind !== UseKind.Move || use.legs.length !== 2) return undefined
        const [first] = use.legs
        const piece = from.board.pyramid(use.pieceId)
        const space = first && destinationOf(from, { ...use, legs: [first] })
        if (!piece || !first || !space) return undefined
        const board = {
            territories: from.board.territories,
            pyramids: from.board.pyramids.map((pyramid) =>
                pyramid.id === use.pieceId
                    ? { ...pyramid, ...space, facing: first.facing ?? pyramid.facing }
                    : pyramid
            )
        }
        return placeOnBoard(
            board,
            (pieceId) => pyramidColor(from, pieceId),
            this.session.layout,
            this.session.view,
            { memory: this.session.layouts, learn: false }
        ).find((placed) => placed.pyramid.id === use.pieceId)
    }

    // How high each leg of a two-leg move rises to clear what it passes.
    private legsVia(
        stop: PlacedPiece,
        before: Map<number, PlacedPiece>,
        after: Map<number, PlacedPiece>
    ): { peaks: [number, number] } | undefined {
        const id = stop.pyramid.id
        const was = before.get(id)
        const ends = after.get(id)
        if (!was || !ends) return undefined
        const still = this.stillPieces(before, after)
        return {
            peaks: [
                this.peakOver(id, was.at, stop.at, still),
                this.peakOver(id, stop.at, ends.at, still)
            ]
        }
    }

    // Moves a pyramid to the Chariot's stop and on to where it ends, a leg at a time, each a hop
    // where it must clear others and a slide where it need not, turning on the leg that turns it.
    private twoLegs(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        was: PlacedPiece,
        stop: PlacedPiece,
        placed: PlacedPiece,
        peaks: [number, number],
        turn: PyramidPose | undefined,
        time: number
    ) {
        this.touched.push(node)
        const id = placed.pyramid.id
        const rise = this.session.view.rise
        const grow = HOP_GROW / (PYRAMID_HEIGHT[PyramidSize.Large] * this.session.layout.pieceScale)
        const offset = (point: Point) => ({ x: point.x - placed.at.x, y: point.y - placed.at.y })
        const points = [offset(was.at), offset(stop.at), { x: 0, y: 0 }]
        const poses = [was.pose, stop.pose, placed.pose]
        setPose(node, points[0])
        for (const leg of [0, 1] as const) {
            const start = points[leg]!
            const end = points[leg + 1]!
            const peak = peaks[leg]
            const progress = { t: 0 }
            timeline.to(
                progress,
                {
                    t: 1,
                    duration: time,
                    ease: peak > 0 ? 'power1.inOut' : 'power2.inOut',
                    onUpdate: () => {
                        const t = progress.t
                        const up = 4 * t * (1 - t) * peak
                        setPose(node, {
                            x: start.x + (end.x - start.x) * t,
                            y: start.y + (end.y - start.y) * t - up * rise,
                            scale: 1 + up * grow
                        })
                    }
                },
                leg * time
            )
            const from = poses[leg]!
            const to = poses[leg + 1]!
            if (turn?.kind === 'turning' && from.kind !== 'turning' && to.kind !== 'turning') {
                const sameWay = JSON.stringify(from) === JSON.stringify(to)
                if (!sameWay) {
                    const turning = { t: 0 }
                    timeline.to(
                        turning,
                        {
                            t: 1,
                            duration: time,
                            ease: 'power1.inOut',
                            onUpdate: () =>
                                paintPyramid(
                                    this.session.view,
                                    {
                                        color: placed.color,
                                        size: pieceSize(id),
                                        pose: { kind: 'turning', from, to, t: turning.t }
                                    },
                                    this.pieceNodes.get(id)
                                )
                        },
                        leg * time
                    )
                }
            }
        }
        timeline.call(() => this.airborne.delete(id), [], 2 * time)
        // A hop lands with a bounce, as a single hop does.
        if (peaks[1] === 0) return
        const bounce = time * 0.18
        timeline.to(
            poseOf(node),
            { y: -BOUNCE * 0.5, duration: bounce, ease: 'power2.out' },
            2 * time
        )
        timeline.to(poseOf(node), { y: 0, duration: bounce, ease: 'power2.in' }, 2 * time + bounce)
    }

    // Hops a pyramid along a parabola to its place, rising `peak` above the table at the top:
    // up the screen as far as the view shows a height, and larger as it nears the viewer, so the
    // hop shows from straight above too. It draws above the others until it lands.
    private hop(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        pieceId: number,
        dx: number,
        dy: number,
        peak: number,
        time: number,
        quick: boolean
    ) {
        this.touched.push(node)
        const pose = poseOf(node)
        const rise = this.session.view.rise
        const grow = HOP_GROW / (PYRAMID_HEIGHT[PyramidSize.Large] * this.session.layout.pieceScale)
        setPose(node, { x: dx, y: dy })
        const progress = { t: 0 }
        timeline.to(
            progress,
            {
                t: 1,
                duration: time,
                ease: 'power1.inOut',
                onUpdate: () => {
                    const t = progress.t
                    const up = 4 * t * (1 - t) * peak
                    setPose(node, {
                        x: dx * (1 - t),
                        y: dy * (1 - t) - up * rise,
                        scale: 1 + up * grow
                    })
                }
            },
            0
        )
        timeline.call(() => this.airborne.delete(pieceId), [], time)
        if (quick) return
        const bounce = time * 0.18
        timeline.to(pose, { y: -BOUNCE * 0.5, duration: bounce, ease: 'power2.out' }, time)
        timeline.to(pose, { y: 0, duration: bounce, ease: 'power2.in' }, time + bounce)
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

    // A pyramid or card new to the board drops in, a pyramid landing with a bounce.
    private dropIn(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        time: number,
        at: number,
        bounce = false
    ) {
        this.touched.push(node)
        setPose(node, { y: -LIFT })
        gsap.set(node, { opacity: 0 })
        if (bounce) this.land(timeline, node, at, time)
        else timeline.to(poseOf(node), { y: 0, duration: time, ease: 'power2.in' }, at)
        timeline.to(node, { opacity: 1, duration: time * 0.4, ease: 'none' }, at)
    }

    // A pyramid sent back to its stash shrinks into its base as it fades.
    private sinkOut(timeline: gsap.core.Timeline, node: SVGGElement, time: number) {
        this.touched.push(node)
        timeline.to(poseOf(node), { scale: 0.1, duration: time, ease: 'power1.in' }, 0)
        timeline.to(node, { opacity: 0, duration: time * 0.5, ease: 'power1.in' }, time * 0.5)
    }

    // A pyramid exchanged for another on its space: grown or shrunk, the new one swells or
    // shrinks from the old one's size and the old one fades into it; replaced by another colour
    // of the same size, the two cross-fade with a swell. The two slide together, over `move`, from
    // where the old one stood to where its card now fits the new one, as the card's others move
    // to fit it, so the change is seen in one place as it goes.
    private exchange(
        timeline: gsap.core.Timeline,
        node: SVGGElement,
        goneNode: SVGGElement | undefined,
        gone: PlacedPiece,
        placed: PlacedPiece,
        quick: boolean,
        move: number
    ) {
        this.touched.push(node)
        const time = quick ? QUICK : RESIZE
        const ratio =
            PYRAMID_BASE[pieceSize(gone.pyramid.id)] / PYRAMID_BASE[pieceSize(placed.pyramid.id)]
        const dx = gone.at.x - placed.at.x
        const dy = gone.at.y - placed.at.y
        const moved = dx !== 0 || dy !== 0
        const resized = ratio !== 1
        setPose(node, { x: dx, y: dy, scale: resized ? ratio : 1 })
        gsap.set(node, { opacity: 0 })
        const settle = quick ? 'power2.out' : resized ? 'back.out(2.2)' : 'power2.out'
        const slide = { duration: move, ease: 'power2.inOut' }
        if (moved) timeline.to(poseOf(node), { x: 0, y: 0, ...slide }, 0)
        if (resized) {
            timeline.to(poseOf(node), { scale: 1, duration: time, ease: settle }, 0)
        } else if (!quick) {
            timeline.to(poseOf(node), { scale: 1.12, duration: time / 2, ease: 'power1.out' }, 0)
            timeline.to(poseOf(node), { scale: 1, duration: time / 2, ease: 'power1.in' }, time / 2)
        }
        timeline.to(node, { opacity: 1, duration: time * 0.45, ease: 'none' }, 0)
        if (!goneNode) return
        this.touched.push(goneNode)
        const goneTo = resized ? 1 / ratio : 1.12
        if (moved) timeline.to(poseOf(goneNode), { x: -dx, y: -dy, ...slide }, 0)
        timeline.to(poseOf(goneNode), { scale: goneTo, duration: time, ease: settle }, 0)
        timeline.to(goneNode, { opacity: 0, duration: time * 0.45, ease: 'none' }, time * 0.15)
    }

    private liftOut(timeline: gsap.core.Timeline, node: SVGGElement, time: number) {
        this.touched.push(node)
        timeline.to(poseOf(node), { y: -LIFT, duration: time, ease: 'power1.in' }, 0)
        timeline.to(node, { opacity: 0, duration: time * 0.6, ease: 'none' }, time * 0.4)
    }

    // Turns a pyramid from one facing to the other over `time`, rolling over an edge as it
    // stands up or lies down, each frame painted onto the elements drawn for the turn.
    private turn(
        timeline: gsap.core.Timeline,
        placed: PlacedPiece,
        start: PyramidPose,
        time: number
    ) {
        if (start.kind !== 'turning') return
        const { from, to } = start
        const view = this.session.view
        const id = placed.pyramid.id
        const progress = { t: 0 }
        timeline.to(
            progress,
            {
                t: 1,
                duration: time,
                ease: 'power1.inOut',
                onUpdate: () =>
                    paintPyramid(
                        view,
                        {
                            color: placed.color,
                            size: pieceSize(id),
                            pose: { kind: 'turning', from, to, t: progress.t }
                        },
                        this.pieceNodes.get(id)
                    )
            },
            0
        )
    }

    // A pyramid turned without an action to show, as History steps back, swells a moment to show
    // it changed.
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
        this.turning.clear()
        this.airborne.clear()
        this.running = undefined
        this.session.cardFlights.flying = []
        this.session.handMotion.settle()
        this.effects.clear()
    }

    private stop() {
        this.running?.kill()
        this.fit.finish()
        this.settle()
    }
}

function spaceKeyOf(space: { x: number; y: number }): string {
    return `${space.x},${space.y}`
}

// How tall a pyramid stands off the table, in its own units: a lying one less than its base.
function bodyHeight(placed: PlacedPiece): number {
    const size = pieceSize(placed.pyramid.id)
    return placed.pose.kind === 'ship' ? PYRAMID_BASE[size] * 0.6 : PYRAMID_HEIGHT[size]
}

function samePiece(a: Pyramid, b: Pyramid): boolean {
    return a.x === b.x && a.y === b.y && a.facing === b.facing
}

// Whether a pyramid turning from one facing to another turns clockwise, seen from above: a
// quarter or half turn round the compass, or any turn up or down.
function clockwise(from: Facing, to: Facing): boolean {
    const compass = [Facing.North, Facing.East, Facing.South, Facing.West]
    const a = compass.indexOf(from)
    const b = compass.indexOf(to)
    if (a < 0 || b < 0) return true
    return (b - a + 4) % 4 !== 3
}

// The actions that lead to `to`: those that led to `from` and the action taking it on, or, as
// Undo or History takes the table back, those before it.
function actionsReaching(
    from: HydratedGnosticaGameState,
    to: HydratedGnosticaGameState,
    actions: readonly GameAction[],
    action: GameAction | undefined
): readonly GameAction[] {
    if (action)
        return actions.some((each) => each.id === action.id) ? actions : [...actions, action]
    const back = from.actionCount - to.actionCount
    return back > 0 ? actions.slice(0, Math.max(0, actions.length - back)) : actions
}
