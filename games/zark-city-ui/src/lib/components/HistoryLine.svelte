<script lang="ts">
    import { sizeName } from '@tabletop/card-territory'
    import { asPyramidColor, PyramidGlyph } from '@tabletop/card-territory-ui'
    import { cardName, STOCK } from '@tabletop/zark-city'
    import type { Description } from '$lib/history/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardBadge from './CardBadge.svelte'

    // A step of a turn, the cards and pyramids it names drawn among its words.
    let { step }: { step: Description } = $props()

    const session = getGameSession()
    const colorOf = (pieceId: number) =>
        asPyramidColor(session.gameState.faction(STOCK.factionOf(pieceId)).color)
</script>

{#each step as part, index (index)}{#if typeof part === 'string'}{part}{:else if 'cardId' in part}<span
            class="card"
            ><CardBadge
                cardId={part.cardId}
                dark={session.darkFaces}
                label={cardName(part.cardId)}
            /></span
        >{:else}{part.whose === undefined ? '' : `${part.whose}’s `}<span
            class="pyramid"
            role="img"
            aria-label={sizeName(STOCK.sizeOf(part.pieceId))}
            ><PyramidGlyph
                color={colorOf(part.pieceId)}
                size={STOCK.sizeOf(part.pieceId)}
                height={25}
            /></span
        >{/if}{/each}

<style>
    /* Drawn over the line's own height, so a line with pictures stands as tall as one of words. */
    .card,
    .pyramid {
        display: inline-block;
        vertical-align: -5px;
    }

    .card {
        width: 20px;
        height: 20px;
        margin-block: -2px;
    }

    .pyramid {
        margin-block: -7px -3px;
        vertical-align: -4px;
    }
</style>
