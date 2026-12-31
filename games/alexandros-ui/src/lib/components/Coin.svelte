<script lang="ts">
    import { PIECE_RADIUS } from '$lib/board/layout.js'
    import CoinFace from './CoinFace.svelte'

    // The coin of the map in a line of text.
    let { value, size = 24 }: { value: number | string; size?: number } = $props()
    const reach = PIECE_RADIUS + 0.5
</script>

<svg
    class="coin"
    viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}
    width={size}
    height={size}
    role="img"
    aria-label={`${value}`}
>
    <CoinFace text={`${value}`} />
</svg>

<style>
    .coin {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.32em;
    }
</style>
