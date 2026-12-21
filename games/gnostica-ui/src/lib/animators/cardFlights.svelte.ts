import type { Attachment } from 'svelte/attachments'
import { gsap } from 'gsap'
import { CARD_LONG, CARD_SHORT, SQUARE_SIDE, squareness } from '$lib/board/geometry.js'

// Where a card shows on screen: its centre, its size standing upright, the turn it is drawn at
// and how far a board tilted away squashes it, as the board draws its cards.
export type Spot = {
    x: number
    y: number
    width: number
    height: number
    turn: number
    squash: number
}

// Where a flight starts or ends, looked up every frame, so a card still lands true on a board
// that eases to a new fit as it flies.
export type SpotOf = () => Spot | undefined

// The shape a flying card has come to, in card units as the board draws it (a tarot card 140 by
// 240, a square tile 172 across), with the turn it is drawn at and how far the board tilted away
// squashes it, for its coins' edges.
export type FlyingShape = { width: number; height: number; turn: number; tilt: number }

export type Flight = { key: string; cardId: number; shape: FlyingShape }

export const TAROT_SHAPE: FlyingShape = { width: CARD_SHORT, height: CARD_LONG, turn: 0, tilt: 1 }

// The width a flying card is drawn at, scaled to each spot it passes.
export const FLYER_WIDTH = 120

// The hand parting for a card flying out of it: how far clear of it the cards in its way go
// (pixels), and how long after it lands they have to close up.
const HAND_MARGIN = 4
const HAND_CLOSE = 0.3
const HAND_LEAD = 0.14
// How quickly the cards in its way follow where they should be (s), and how far ahead along
// its way they look for it.
const HAND_EASE = 0.06
const HAND_AHEAD = [0, 0.05, 0.1, 0.15]

// How tall a card is for its width, `square` of the way from a tarot card to a square tile.
const tallness = (square: number) => CARD_LONG / CARD_SHORT + (1 - CARD_LONG / CARD_SHORT) * square
// How far a flying card has changed shape `t` of the way: once it is off, and done before it
// lands, so it is the shape of where it leaves and where it lands as it crosses over to them.
function reshaped(t: number): number {
    const u = Math.min(1, Math.max(0, (t - 0.1) / 0.75))
    return u * u * (3 - 2 * u)
}

// Cards flying between the hand, the piles, a colour's player card and the board, drawn over
// the whole table. The board's animator plans each flight and puts it on its timeline; the
// places a card can fly from or to attach here, so their spots can be found.
export class CardFlights {
    flying: Flight[] = $state([])

    private readonly handCards = new Map<number, HTMLElement>()
    private readonly factionCards = new Map<number, HTMLElement>()
    private readonly flyers = new Map<string, HTMLElement>()
    private drawPileNode: HTMLElement | undefined
    // Cards of the hand parted for a card flying out of it, put back when the move ends.
    private parted: HTMLElement[] = []
    private discardPileNode: HTMLElement | undefined

    handCard(cardId: number): Attachment<HTMLElement> {
        return (node) => register(this.handCards, cardId, node)
    }

    faction(factionId: number): Attachment<HTMLElement> {
        return (node) => register(this.factionCards, factionId, node)
    }

    flyer(key: string): Attachment<HTMLElement> {
        return (node) => register(this.flyers, key, node)
    }

    readonly drawPile: Attachment<HTMLElement> = (node) => {
        this.drawPileNode = node
        return () => {
            if (this.drawPileNode === node) this.drawPileNode = undefined
        }
    }

    readonly discardPile: Attachment<HTMLElement> = (node) => {
        this.discardPileNode = node
        return () => {
            if (this.discardPileNode === node) this.discardPileNode = undefined
        }
    }

    // The face of a card in the hand shown, to hide as it flies off.
    handFace(cardId: number): HTMLElement | undefined {
        return this.handCards.get(cardId)?.querySelector<HTMLElement>('.face') ?? undefined
    }

    fromHand(cardId: number): SpotOf | undefined {
        const face = this.handFace(cardId)
        if (!face) return undefined
        return () => {
            const tilt = parseFloat(getComputedStyle(face).getPropertyValue('--tilt')) || 0
            return spotOf(face, tilt)
        }
    }

    drawPileSpot(): SpotOf | undefined {
        const node = this.drawPileNode
        return node ? () => spotOf(node) : undefined
    }

    discardPileSpot(): SpotOf | undefined {
        const node = this.discardPileNode
        return node ? () => spotOf(node) : undefined
    }

    // The fan of card backs on a colour's player card, where the cards traded with it go and come
    // from; none where the player cards are not shown.
    factionFan(factionId: number): HTMLElement | undefined {
        const node = this.factionCards.get(factionId)
        return node && node.offsetWidth > 0 ? node : undefined
    }

    // A colour's player card, which a card played from a hand not shown comes from, small.
    factionSpot(factionId: number): SpotOf | undefined {
        const node = this.factionCards.get(factionId)
        if (!node || node.offsetWidth === 0) return undefined
        return () => {
            const box = node.getBoundingClientRect()
            const width = Math.min(box.height * 0.9 * (140 / 240), 40)
            return {
                x: box.left + box.width / 2,
                y: box.top + box.height / 2,
                width,
                height: (width * 240) / 140,
                turn: 0,
                squash: 1
            }
        }
    }

    // Flies a card from one spot to another over `time` from `at`, rising a little on the way,
    // and changing shape between theirs, a tarot card's and a square tile's, its art never
    // stretched (CardDrawing). It shows from the start, or fades in from nothing as it leaves a
    // place too small to show it.
    fly(
        timeline: gsap.core.Timeline,
        key: string,
        from: SpotOf,
        to: SpotOf,
        { at, time, fadeIn = false }: { at: number; time: number; fadeIn?: boolean }
    ): HTMLElement | undefined {
        const node = this.flyers.get(key)
        const flight = this.flying.find((flying) => flying.key === key)
        if (!node || !flight) return undefined
        const progress = { t: 0 }
        const write = () => {
            const start = from()
            const end = to()
            if (start && end) draw(node, flight, flightAt(start, end, progress.t))
        }
        write()
        // Not shown before it leaves: until then the card is still where it leaves from.
        gsap.set(node, { opacity: 0 })
        if (!fadeIn) timeline.set(node, { opacity: 1 }, at)
        timeline.to(
            progress,
            { t: 1, duration: time, ease: FLIGHT_EASE, onUpdate: write, onStart: write },
            at
        )
        if (fadeIn) timeline.to(node, { opacity: 1, duration: time * 0.2, ease: 'none' }, at)
        return node
    }

    // The hand parts for a card flying out of it, over `time` from `at`. The cards after it in
    // the fan, drawn over it, slide right together as far as uncovers its way out, so it rises
    // out from under them rather than through them; those before it lie under it, and it flies
    // over them. A card in play over the hand (the card played from it, and any lying on it)
    // that its way crosses slides aside, the shorter way. They start `lead` before it leaves, so
    // they are out of its way as it goes; each frame they make way for where it is and is about
    // to be, wherever they are themselves moving to, and ease back once it has passed.
    partHand(
        timeline: gsap.core.Timeline,
        cardId: number,
        from: SpotOf,
        to: SpotOf,
        { at, time, lead }: { at: number; time: number; lead: number }
    ) {
        const own = this.handCards.get(cardId)
        if (!own) return
        const later = [...this.handCards]
            .filter(
                ([other, node]) =>
                    other !== cardId &&
                    !node.closest('.slot.out') &&
                    own.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
            )
            .map(([, node]) => node)
        const inPlay = [
            ...[...this.handCards.values()].filter((node) => node.closest('.slot.out')),
            ...document.querySelectorAll<HTMLElement>('.in-play .played')
        ]
        // The fan's cards over it go right together; each card in play goes its own way.
        const groups: { nodes: HTMLElement[]; way: number; shift: number }[] = [
            ...(later.length > 0 ? [{ nodes: later, way: 1, shift: 0 }] : []),
            ...inPlay.map((node) => ({ nodes: [node], way: 0, shift: 0 }))
        ]
        if (groups.length === 0) return
        for (const group of groups) this.parted.push(...group.nodes)
        const ease = gsap.parseEase(FLIGHT_EASE)
        const faceOf = (node: HTMLElement) =>
            (node.querySelector<HTMLElement>('.face svg') ?? node).getBoundingClientRect()
        const whole = time + HAND_CLOSE
        const clock = { elapsed: -lead }
        let before = -lead
        const frame = () => {
            const elapsed = clock.elapsed
            const step = Math.max(0, elapsed - before)
            before = elapsed
            const start = from()
            const end = to()
            // Where the flying card is and is about to be, while it flies.
            const boxes =
                start && end && elapsed < time
                    ? HAND_AHEAD.map((ahead) => {
                          const flight = flightAt(
                              start,
                              end,
                              Math.min(1, ease(Math.max(0, elapsed) / time) + ahead)
                          )
                          const turn = (flight.turn * Math.PI) / 180
                          const cos = Math.abs(Math.cos(turn))
                          const sin = Math.abs(Math.sin(turn))
                          const across = (cos * flight.width + sin * flight.height) / 2
                          const down =
                              ((sin * flight.width + cos * flight.height) / 2) * flight.squash
                          return {
                              left: flight.x - across,
                              right: flight.x + across,
                              top: flight.y - down,
                              bottom: flight.y + down
                          }
                      })
                    : []
            const most = (start?.width ?? 0) * 1.5
            for (const group of groups) {
                let target = 0
                for (const node of group.nodes) {
                    // Where it is without the way it has made.
                    const face = faceOf(node)
                    const left = face.left - group.shift
                    const right = face.right - group.shift
                    for (const box of boxes) {
                        if (
                            box.right <= left ||
                            box.left >= right ||
                            box.bottom <= face.top ||
                            box.top >= face.bottom
                        )
                            continue
                        const rightward = box.right + HAND_MARGIN - left
                        const leftward = right + HAND_MARGIN - box.left
                        if (group.way === 0) group.way = rightward <= leftward ? 1 : -1
                        target = Math.max(target, group.way > 0 ? rightward : leftward)
                    }
                }
                const goal = Math.min(target, most) * (group.way || 1)
                group.shift += (goal - group.shift) * (1 - Math.exp(-step / HAND_EASE))
                if (elapsed >= whole) group.shift = 0
                for (const node of group.nodes) {
                    node.style.translate = Math.abs(group.shift) < 0.25 ? '' : `${group.shift}px 0`
                }
            }
        }
        timeline.to(
            clock,
            { elapsed: whole, duration: whole + lead, ease: 'none', onUpdate: frame },
            at - lead
        )
    }

    // How long before a card flies out of the hand the cards in its way start to part: none
    // where nothing lies in its way, the last card of the fan with no card in play.
    handLead(cardId: number): number {
        const own = this.handCards.get(cardId)
        if (!own) return 0
        const inWay = [...this.handCards].some(
            ([other, node]) =>
                other !== cardId &&
                (node.closest('.slot.out') !== null ||
                    own.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)
        )
        return inWay || document.querySelector('.in-play .played') ? HAND_LEAD : 0
    }

    // Puts back the hand's cards parted for a card flying out of it.
    closeHand() {
        for (const node of this.parted) node.style.translate = ''
        this.parted = []
    }

    // Moves a card that has flown, or is about to fly, along the table with the board's drawing
    // of it, from one spot to another over `time` from `at` as `ease` goes: the board draws the
    // part of it on the board, under the pyramids it slides under, and the flying card the part
    // past the board's edge, where `shown` (the board's area on screen) ends, so the card shows
    // whole as it slides in from the side of the hand, or out towards the discard pile.
    slideWithBoard(
        timeline: gsap.core.Timeline,
        key: string,
        from: SpotOf,
        to: SpotOf,
        shown: () => DOMRect | undefined,
        { at, time, ease }: { at: number; time: number; ease: string }
    ) {
        const node = this.flyers.get(key)
        const flight = this.flying.find((flying) => flying.key === key)
        const clip = node?.parentElement
        if (!node || !flight || !clip) return
        const progress = { t: 0 }
        const write = () => {
            const start = from()
            const end = to()
            const board = shown()
            if (!start || !end) return
            const t = progress.t
            const mix = (a: number, b: number) => a + (b - a) * t
            draw(node, flight, {
                x: mix(start.x, end.x),
                y: mix(start.y, end.y),
                width: mix(start.width, end.width),
                height: mix(start.height, end.height),
                square: squareness(end.width, end.height),
                turn: mix(start.turn, end.turn),
                squash: mix(start.squash, end.squash)
            })
            // Everything but the board's area, a hole cut in the whole screen.
            clip.style.clipPath = board
                ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ` +
                  `${board.left}px ${board.top}px, ${board.left}px ${board.bottom}px, ` +
                  `${board.right}px ${board.bottom}px, ${board.right}px ${board.top}px, ` +
                  `${board.left}px ${board.top}px)`
                : ''
        }
        timeline.set(node, { opacity: 1 }, at)
        timeline.to(progress, { t: 1, duration: time, ease, onUpdate: write, onStart: write }, at)
        timeline.call(() => (clip.style.clipPath = ''), [], at + time)
    }

    // Where a flyer landed, as the place taking it from there (handFlight) measures a card: with
    // the margin round a card in hand (HandCard).
    landed(node: HTMLElement): DOMRect {
        const box = node.getBoundingClientRect()
        const width = (box.width * 144) / 140
        const height = (box.height * 244) / 240
        return new DOMRect(
            box.left + (box.width - width) / 2,
            box.top + (box.height - height) / 2,
            width,
            height
        )
    }
}

// Draws a flying card where and as it is on screen: its centre, its size upright, how square it
// has come to be, and how it is turned and squashed.
function draw(
    node: HTMLElement,
    flight: Flight,
    at: {
        x: number
        y: number
        width: number
        height: number
        square: number
        turn: number
        squash: number
    }
) {
    const tall = tallness(at.square)
    const units = CARD_SHORT + (SQUARE_SIDE - CARD_SHORT) * at.square
    flight.shape = { width: units, height: units * tall, turn: at.turn, tilt: at.squash }
    const drawn = FLYER_WIDTH * tall
    node.style.height = `${drawn}px`
    node.style.transform =
        `translate(${at.x - FLYER_WIDTH / 2}px, ${at.y - drawn / 2}px) ` +
        `scale(1, ${at.squash}) rotate(${at.turn}deg) ` +
        `scale(${at.width / FLYER_WIDTH}, ${at.height / drawn})`
}

// How a flight goes, `t` of the way from one spot to the other: its centre on screen, rising a
// little on the way; its size there, upright; how square it has come to be; and how it is turned
// and squashed.
export function flightAt(start: Spot, end: Spot, t: number) {
    const mix = (a: number, b: number) => a + (b - a) * t
    const arc = Math.sin(Math.PI * t)
    const reach = Math.hypot(end.x - start.x, end.y - start.y)
    const swell = 1 + 0.08 * arc
    const squareFrom = squareness(start.width, start.height)
    const squareTo = squareness(end.width, end.height)
    const square = squareFrom + (squareTo - squareFrom) * reshaped(t)
    // On screen as wide as between the two spots, and as tall as its shape is for that, put right
    // by as much as either spot is off its shape, so it lands true.
    const off = (spot: Spot, at: number) => spot.height / (spot.width * tallness(at))
    const width = mix(start.width, end.width) * swell
    return {
        x: mix(start.x, end.x),
        y: mix(start.y, end.y) - Math.min(70, reach * 0.18) * arc,
        width,
        height: width * tallness(square) * mix(off(start, squareFrom), off(end, squareTo)),
        square,
        turn: mix(start.turn, end.turn),
        squash: mix(start.squash, end.squash)
    }
}

// How a flight eases along its way.
export const FLIGHT_EASE = 'power2.inOut'

function register<K>(nodes: Map<K, HTMLElement>, key: K, node: HTMLElement) {
    nodes.set(key, node)
    return () => {
        if (nodes.get(key) === node) nodes.delete(key)
    }
}

// The spot a place in the hand or the piles shows a card at: its centre, as it is turned, and the
// card's own size inside the margin round it (HandCard: 140 by 240 in 144 by 244).
function spotOf(node: HTMLElement, turn = 0): Spot {
    const box = node.getBoundingClientRect()
    return {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        width: (node.offsetWidth * 140) / 144,
        height: (node.offsetHeight * 240) / 244,
        turn,
        squash: 1
    }
}
