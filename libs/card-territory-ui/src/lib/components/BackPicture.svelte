<script lang="ts">
    import { cardRules } from '../board/cardRules.js'
    import type { BackLook } from '../board/cardBacks.js'
    import CardBack from './CardBack.svelte'

    // A card's back filling a box drawn in HTML, as the draw pile and the players' hands are: the
    // minimal backs drawn as on the board (CardBack).
    let { look }: { look: BackLook } = $props()
    const long = cardRules.tallLong
</script>

<svg
    class="back-picture"
    viewBox="-70 {-long / 2} 140 {long}"
    preserveAspectRatio="none"
    aria-hidden="true"
>
    <CardBack width={140} height={long} {look} />
</svg>

<style>
    .back-picture {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
</style>
