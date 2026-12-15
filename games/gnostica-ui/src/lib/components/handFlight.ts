import { fade, type TransitionConfig } from 'svelte/transition'
import { cubicOut } from 'svelte/easing'
import { prefersReducedMotion } from 'svelte/motion'

// A card flies between the hand, the place over it where a played card shows, and the discard
// pile: each place sends a card it loses and receives one it gains, keyed by card id. The card
// received flies, whole, from where the card sent was, and the card sent vanishes at once, so a
// card blown up or turned as it was sent leaves no fading copy behind.
type Key = { key: number }
const sent = new Map<number, DOMRect>()
const received = new Map<number, DOMRect>()
const duration = () => (prefersReducedMotion.current ? 0 : 380)
const fallback = (node: Element) => fade(node, { duration: prefersReducedMotion.current ? 0 : 160 })

function flyFrom(from: DOMRect, node: Element): TransitionConfig {
    const to = node.getBoundingClientRect()
    const dx = from.left - to.left
    const dy = from.top - to.top
    const dw = to.width > 0 ? from.width / to.width : 1
    const dh = to.height > 0 ? from.height / to.height : 1
    const style = getComputedStyle(node).transform
    const transform = style === 'none' ? '' : style
    return {
        duration: duration(),
        easing: cubicOut,
        css: (t, u) => `
            transform-origin: top left;
            transform: ${transform} translate(${u * dx}px, ${u * dy}px)
                scale(${t + (1 - t) * dw}, ${t + (1 - t) * dh});
        `
    }
}

export function sendCard(node: Element, { key }: Key): () => TransitionConfig {
    sent.set(key, node.getBoundingClientRect())
    return () => {
        if (received.has(key)) {
            received.delete(key)
            return { duration: 0, css: () => 'opacity: 0;' }
        }
        sent.delete(key)
        return fallback(node)
    }
}

export function receiveCard(node: Element, { key }: Key): () => TransitionConfig {
    received.set(key, node.getBoundingClientRect())
    return () => {
        const from = sent.get(key)
        if (from) {
            sent.delete(key)
            return flyFrom(from, node)
        }
        received.delete(key)
        return fallback(node)
    }
}
