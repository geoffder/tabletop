<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { EMBLEM_FIGURES, LINE_WIDTH } from '$lib/board/emblems.js'
    import { SLIP } from '$lib/board/palette.js'

    // An emblem's figure about 0,0 in an SVG, in a box `size` across.
    let { emblem, size, color = SLIP }: { emblem: Emblem; size: number; color?: string } = $props()

    const figure = $derived(EMBLEM_FIGURES[emblem])
</script>

<g transform={`scale(${size / 100})`}>
    <path d={figure.fill} fill={color} fill-rule="evenodd"></path>
    {#if figure.line}
        <path
            d={figure.line}
            fill="none"
            stroke={color}
            stroke-width={LINE_WIDTH}
            stroke-linecap="round"
        ></path>
    {/if}
</g>
