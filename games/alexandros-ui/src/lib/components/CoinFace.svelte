<script lang="ts">
    import { PIECE_RADIUS } from '$lib/board/layout.js'
    import { coinNumberHeight, numberPath } from '$lib/board/numbers.js'
    import { INK } from '$lib/board/palette.js'

    // What a levy brings, struck on a gold coin about 0,0 in an SVG: `open` for a province the
    // player could take now, `planned` for one a march being weighed would form or cut down.
    let { text, tone = 'plain' }: { text: string; tone?: 'plain' | 'open' | 'planned' } = $props()

    const number = $derived(numberPath(text, 0, 0, coinNumberHeight(text)))
</script>

<circle r={PIECE_RADIUS} fill={INK}></circle>
{#if tone === 'planned'}
    <circle r={PIECE_RADIUS - 2} class="planned"></circle>
    <path d={number} class="planned-number"></path>
{:else}
    {#if tone === 'open'}<circle r={PIECE_RADIUS - 1} class="open"></circle>{/if}
    <!-- Smaller within its ring: its edge below, then its raised rim and the field the number is
         struck on. -->
    <g transform={tone === 'open' ? 'scale(0.86)' : undefined}>
        <circle r="19.8" fill={INK}></circle>
        <circle r="18.6" cy="0.5" fill="#9a6415"></circle>
        <circle r="18.2" cy="-0.7" fill="#ffe08c"></circle>
        <circle r="15.6" cy="-0.7" fill="#b87a1e"></circle>
        <circle r="15.5" cy="0" fill="#f4c04a"></circle>
    </g>
    <path
        d={number}
        transform={tone === 'open' ? 'translate(0 -0.3) scale(0.94)' : 'translate(0 -0.3)'}
        fill="#1d1512"
    ></path>
{/if}

<style>
    .open {
        fill: #16dcf7;
    }

    .planned {
        fill: #150d0a;
        stroke: var(--sx-mark);
        stroke-width: 1.5;
    }

    .planned-number {
        fill: var(--sx-mark);
    }
</style>
