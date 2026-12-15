<script lang="ts">
    import type { PowerKind } from '@tabletop/gnostica'
    import { ICONS, POWER_TINTS } from '$lib/board/icons.js'

    // A power as a coin, like the sticker sheet's: an icon in a ring, inside an SVG. A blank coin
    // has no power.
    let {
        kind,
        x = 0,
        y = 0,
        r = 12,
        tinted = true
    }: { kind?: PowerKind; x?: number; y?: number; r?: number; tinted?: boolean } = $props()

    const drawing = $derived(kind ? ICONS[kind] : undefined)
    const tint = $derived((tinted && kind ? POWER_TINTS[kind] : undefined) ?? '#3b2b1a')
    const scale = $derived(r / 12)
</script>

<g transform="translate({x} {y})">
    <circle r={r * 1.02} cx={r * 0.08} cy={r * 0.1} fill="rgb(40 25 10 / 0.35)"></circle>
    <circle {r} fill="#fbf6e9" stroke="#3b2b1a" stroke-width={r * 0.09}></circle>
    {#if drawing}
        <g
            transform="scale({scale * 0.82}) translate(-12 -12)"
            fill="none"
            stroke={tint}
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
        >
            {#each drawing.lines as d, index (index)}
                <path {d}></path>
            {/each}
            {#each drawing.fill ?? [] as d, index (index)}
                <path {d} fill={tint}></path>
            {/each}
        </g>
    {/if}
</g>
