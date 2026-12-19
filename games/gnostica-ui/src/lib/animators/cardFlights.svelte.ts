import type { Attachment } from 'svelte/attachments'
import { gsap } from 'gsap'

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

export type Flight = { key: string; cardId: number }

// The width a flying card is drawn at, stretched to each spot it passes.
export const FLYER_WIDTH = 120

// Cards flying between the hand, the piles, a colour's player card and the board, drawn over
// the whole table. The board's animator plans each flight and puts it on its timeline; the
// places a card can fly from or to attach here, so their spots can be found.
export class CardFlights {
    flying: Flight[] = $state([])

    private readonly handCards = new Map<number, HTMLElement>()
    private readonly factionCards = new Map<number, HTMLElement>()
    private readonly flyers = new Map<string, HTMLElement>()
    private drawPileNode: HTMLElement | undefined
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
            const width = Math.min(box.height * 0.9 * (144 / 244), 40)
            return {
                x: box.left + box.width / 2,
                y: box.top + box.height / 2,
                width,
                height: (width * 244) / 144,
                turn: 0,
                squash: 1
            }
        }
    }

    // Flies a card from one spot to another over `time` from `at`, rising a little on the way. It
    // shows from the start, or fades in from nothing as it leaves a place too small to show it.
    fly(
        timeline: gsap.core.Timeline,
        key: string,
        from: SpotOf,
        to: SpotOf,
        { at, time, fadeIn = false }: { at: number; time: number; fadeIn?: boolean }
    ): HTMLElement | undefined {
        const node = this.flyers.get(key)
        if (!node) return undefined
        const height = node.offsetHeight || (FLYER_WIDTH * 244) / 144
        const progress = { t: 0 }
        const write = () => {
            const start = from()
            const end = to()
            if (!start || !end) return
            const t = progress.t
            const mix = (a: number, b: number) => a + (b - a) * t
            const arc = Math.sin(Math.PI * t)
            const reach = Math.hypot(end.x - start.x, end.y - start.y)
            const swell = 1 + 0.08 * arc
            const x = mix(start.x, end.x)
            const y = mix(start.y, end.y) - Math.min(70, reach * 0.18) * arc
            node.style.transform =
                `translate(${x - FLYER_WIDTH / 2}px, ${y - height / 2}px) ` +
                `scale(1, ${mix(start.squash, end.squash)}) rotate(${mix(start.turn, end.turn)}deg) ` +
                `scale(${(mix(start.width, end.width) * swell) / FLYER_WIDTH}, ` +
                `${(mix(start.height, end.height) * swell) / height})`
        }
        write()
        gsap.set(node, { opacity: fadeIn ? 0 : 1 })
        timeline.to(
            progress,
            { t: 1, duration: time, ease: 'power2.inOut', onUpdate: write, onStart: write },
            at
        )
        if (fadeIn) timeline.to(node, { opacity: 1, duration: time * 0.2, ease: 'none' }, at)
        return node
    }
}

function register<K>(nodes: Map<K, HTMLElement>, key: K, node: HTMLElement) {
    nodes.set(key, node)
    return () => {
        if (nodes.get(key) === node) nodes.delete(key)
    }
}

// The spot an element shows a card at: its centre, as it is turned, and its own size.
function spotOf(node: HTMLElement, turn = 0): Spot {
    const box = node.getBoundingClientRect()
    return {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        width: node.offsetWidth,
        height: node.offsetHeight,
        turn,
        squash: 1
    }
}
