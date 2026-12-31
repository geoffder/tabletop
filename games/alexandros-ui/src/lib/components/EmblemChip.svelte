<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { EMBLEM_COLORS, INK } from '$lib/board/palette.js'
    import EmblemFigure from './EmblemFigure.svelte'

    // An emblem in a line of text: a small tile of its glaze.
    let { emblem, height = 22 }: { emblem: Emblem; height?: number } = $props()
</script>

<svg
    class="emblem-chip"
    viewBox="0 0 44 50"
    width={height * 0.88}
    {height}
    role="img"
    aria-label={emblem}
>
    <rect x="1" y="1" width="42" height="48" rx="6" fill={INK}></rect>
    <rect x="3" y="3" width="38" height="44" rx="4" fill={EMBLEM_COLORS[emblem]}></rect>
    <g transform="translate(22 25)"><EmblemFigure {emblem} size={36} /></g>
</svg>

<style>
    .emblem-chip {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.32em;
    }
</style>
