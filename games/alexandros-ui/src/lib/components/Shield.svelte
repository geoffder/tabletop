<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { PIECE_RADIUS } from '$lib/board/layout.js'
    import { INK, SLIP } from '$lib/board/palette.js'
    import EmblemFigure from './EmblemFigure.svelte'

    // A guard: a round shield in its player's colour, blazoned with the emblem it stands on. Drawn
    // about 0,0 in an SVG, `radius` from its middle to its rim.
    let {
        color,
        ink,
        emblem,
        radius = PIECE_RADIUS
    }: { color: string; ink: string; emblem?: Emblem; radius?: number } = $props()
</script>

<g transform={`scale(${radius / 31})`}>
    <circle r="31" fill={INK}></circle>
    <circle r="29" fill={SLIP}></circle>
    <circle r="24.5" fill={color}></circle>
    <path d="M-21 -11 A24 24 0 0 1 21 -11 A30 30 0 0 0 -21 -11 Z" fill="#fff" fill-opacity="0.2"
    ></path>
    {#if emblem}
        <EmblemFigure {emblem} size={38} color={ink} />
    {:else}
        <circle r="7" fill={ink}></circle>
        <circle r="16" fill="none" stroke={ink} stroke-width="2.4"></circle>
    {/if}
</g>
