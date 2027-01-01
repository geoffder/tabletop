<script lang="ts">
    import type { Card } from '@tabletop/king-is-dead'
    import { CARD_ART, CARD_BACK } from '$lib/board/cardArt.js'
    import { CARD_NAMES } from '$lib/model/describe.js'

    // A card, or its back; only the picture of it where it is too small for its name to be read.
    let { card, named = true }: { card?: Card; named?: boolean } = $props()
</script>

<span class="leaf" class:cropped={!named}>
    <img
        src={card ? CARD_ART[card] : CARD_BACK}
        alt={card ? CARD_NAMES[card] : 'Card'}
        decoding="sync"
        draggable="false"
    />
</span>

<style>
    .leaf {
        display: block;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: 7.5% / 5.7%;
        box-shadow:
            0 0 0 1px rgb(51 35 26 / 0.8),
            0 2px 4px rgb(43 28 16 / 0.35);
    }

    img {
        display: block;
        width: 100%;
        height: auto;
    }

    .cropped {
        border-radius: 9%;
    }

    /* The miniature alone, without the leaf round it. */
    .cropped img {
        width: 110%;
        max-width: none;
        margin: -4.5% 0 0 -5%;
    }
</style>
