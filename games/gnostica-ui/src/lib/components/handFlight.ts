import { fade, type TransitionConfig } from 'svelte/transition'
import { cubicOut } from 'svelte/easing'
import { prefersReducedMotion } from 'svelte/motion'

// A card flies between the hand, the place over it where a played card shows, and the discard
// pile: each place sends a card it loses and receives one it gains, keyed by card id. The card
// received flies, whole, from where the card sent was, and the card sent vanishes at once, so a
// card blown up or turned as it was sent leaves no fading copy behind. A card received that no
// place sent comes from `from`, such as the draw pile, when given.
type Key = {
    key: number
    from?: () => Element | undefined
    // Where a card sent that no place receives goes, such as the player card of a colour it is
    // traded to.
    to?: () => Element | undefined
}
const sent = new Map<number, DOMRect>()
const received = new Map<number, DOMRect>()
const duration = () => (prefersReducedMotion.current ? 0 : 380)
const fallback = (node: Element) => fade(node, { duration: prefersReducedMotion.current ? 0 : 160 })

// Cards that fly together leave one after another: those passed between places first, then
// those drawn, once any cards they replace are on their way.
const PASS_GAP = 70
const DRAW_START = 140
const DRAW_GAP = 90
let passed = 0
let drawn = 0
let batchOpen = false

function nextDelay(fromSender: boolean): number {
    if (!batchOpen) {
        batchOpen = true
        requestAnimationFrame(() => {
            passed = 0
            drawn = 0
            batchOpen = false
        })
    }
    if (prefersReducedMotion.current) return 0
    if (fromSender) return passed++ * PASS_GAP
    const start = passed > 0 || sent.size > 0 ? DRAW_START : 0
    return start + drawn++ * DRAW_GAP
}

// A card drawn shows only once it leaves the pile, not face up on it while it waits its turn.
function flyFrom(from: DOMRect, node: Element, delay: number, drawn = false): TransitionConfig {
    const to = node.getBoundingClientRect()
    // Screen pixels to the node's own, for a node inside a card blown up.
    const outer =
        node instanceof HTMLElement && node.offsetWidth > 0 ? to.width / node.offsetWidth : 1
    const dx = (from.left - to.left) / outer
    const dy = (from.top - to.top) / outer
    const dw = to.width > 0 ? from.width / to.width : 1
    const dh = to.height > 0 ? from.height / to.height : 1
    const style = getComputedStyle(node).transform
    const transform = style === 'none' ? '' : style
    return {
        delay,
        duration: duration(),
        easing: cubicOut,
        css: (t, u) => `
            transform-origin: top left;
            opacity: ${drawn ? Math.min(1, t * 8) : 1};
            transform: ${transform} translate(${u * dx}px, ${u * dy}px)
                scale(${t + (1 - t) * dw}, ${t + (1 - t) * dh});
        `
    }
}

// A card that flew here from somewhere drawn apart, such as the board, lands where the place
// receiving it will show it: the place takes it from there as if a place had sent it.
export function handOff(key: number, rect: DOMRect) {
    sent.set(key, rect)
    setTimeout(() => {
        if (sent.get(key) === rect) sent.delete(key)
    }, 1500)
}

export function sendCard(node: Element, { key, to }: Key): () => TransitionConfig {
    sent.set(key, node.getBoundingClientRect())
    return () => {
        if (received.has(key)) {
            received.delete(key)
            return { duration: 0, css: () => 'opacity: 0;' }
        }
        sent.delete(key)
        const target = to?.()
        if (target) return flyTo(target.getBoundingClientRect(), node, nextDelay(true))
        return fallback(node)
    }
}

// A card sent to a place drawn apart flies there, shrinking to its size, and fades as it lands.
function flyTo(to: DOMRect, node: Element, delay: number): TransitionConfig {
    const from = node.getBoundingClientRect()
    const outer =
        node instanceof HTMLElement && node.offsetWidth > 0 ? from.width / node.offsetWidth : 1
    const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / outer
    const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / outer
    const scale = from.height > 0 ? Math.min(1, to.height / from.height) : 1
    const style = getComputedStyle(node).transform
    const transform = style === 'none' ? '' : style
    return {
        delay,
        duration: duration(),
        easing: cubicOut,
        css: (t, u) => `
            transform-origin: center;
            opacity: ${Math.min(1, t * 4)};
            transform: ${transform} translate(${u * dx}px, ${u * dy}px) scale(${t + u * scale});
        `
    }
}

export function receiveCard(node: Element, { key, from }: Key): () => TransitionConfig {
    received.set(key, node.getBoundingClientRect())
    return () => {
        const passedFrom = sent.get(key)
        if (passedFrom) {
            sent.delete(key)
            return flyFrom(passedFrom, node, nextDelay(true))
        }
        received.delete(key)
        const origin = from?.()
        if (origin) return flyFrom(origin.getBoundingClientRect(), node, nextDelay(false), true)
        return fallback(node)
    }
}
