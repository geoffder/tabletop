<script lang="ts">
    import { PIECE_RADIUS } from '$lib/board/layout.js'
    import { coinNumberHeight, numberPath } from '$lib/board/numbers.js'
    import { INK } from '$lib/board/palette.js'

    // What a levy brings, struck on a silver coin about 0,0 in an SVG: `open` for a province the
    // player could take now, `planned` for one a march being weighed would form or cut down.
    let { text, tone = 'plain' }: { text: string; tone?: 'plain' | 'open' | 'planned' } = $props()
</script>

<circle r={PIECE_RADIUS} fill={INK}></circle>
<circle r={PIECE_RADIUS - 2} class={tone}></circle>
<path d={numberPath(text, 0, 0, coinNumberHeight(text))} class={`number ${tone}`}></path>

<style>
    .plain {
        fill: #d9dad6;
    }

    .open {
        fill: var(--sx-mark);
    }

    .planned {
        fill: #150d0a;
        stroke: var(--sx-mark);
        stroke-width: 1.5;
    }

    .number {
        fill: #1d1512;
        stroke: none;
    }

    .number.planned {
        fill: var(--sx-mark);
    }
</style>
