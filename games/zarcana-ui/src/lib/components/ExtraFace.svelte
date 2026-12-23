<script lang="ts">
    import { GATEWAY } from '@tabletop/zarcana'

    // The Gateway's and the Doppelganger's faces, which the tarot's art does not have: a
    // parchment card with its name and an emblem, an arch or two faces.
    let { cardId, width, height }: { cardId: number; width: number; height: number } = $props()

    const corner = $derived(Math.min(width, height) * 0.06)
    const unit = $derived(Math.min(width, height) / 140)
    const gateway = $derived(cardId === GATEWAY)
</script>

<rect
    x={-width / 2}
    y={-height / 2}
    {width}
    {height}
    rx={corner}
    fill="#efe3c4"
    stroke="#3b2b1a"
    stroke-width={2 * unit}
></rect>
<rect
    x={-width / 2 + 8 * unit}
    y={-height / 2 + 8 * unit}
    width={width - 16 * unit}
    height={height - 16 * unit}
    rx={corner / 2}
    fill="none"
    stroke="#7a5a2a"
    stroke-width={1.5 * unit}
></rect>
<g transform="scale({unit})" fill="none" stroke="#3b2b1a" stroke-width="3" stroke-linecap="round">
    {#if gateway}
        <path d="M -30 35 V -5 A 30 30 0 0 1 30 -5 V 35"></path>
        <path d="M -18 35 V 0 A 18 18 0 0 1 18 0 V 35" stroke="#7a5a2a"></path>
        <path d="M -40 35 H 40"></path>
    {:else}
        <circle cx="-16" cy="-6" r="16"></circle>
        <circle cx="16" cy="-6" r="16" stroke="#7a5a2a"></circle>
        <path d="M -34 34 Q -16 14 2 34 M -2 34 Q 16 14 34 34"></path>
    {/if}
</g>
<text
    x="0"
    y={height / 2 - 18 * unit}
    text-anchor="middle"
    font-family="Georgia, serif"
    font-size={13 * unit}
    font-weight="bold"
    fill="#3b2b1a">{gateway ? 'THE GATEWAY' : 'DOPPELGANGER'}</text
>
