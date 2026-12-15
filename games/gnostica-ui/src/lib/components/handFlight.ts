import { crossfade, fade } from 'svelte/transition'
import { cubicOut } from 'svelte/easing'
import { prefersReducedMotion } from 'svelte/motion'

// A card flies between the hand, the place over it where a played card shows, and the discard
// pile: each place sends a card it loses and receives one it gains, keyed by card id.
export const [sendCard, receiveCard] = crossfade({
    duration: () => (prefersReducedMotion.current ? 0 : 380),
    easing: cubicOut,
    fallback: (node) => fade(node, { duration: prefersReducedMotion.current ? 0 : 160 })
})
