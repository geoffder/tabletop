<script lang="ts">
    import { CardBack, TarotFace } from '@tabletop/card-territory-ui'
    import { isExtraCard } from '@tabletop/zarcana'
    import ExtraFace from './ExtraFace.svelte'

    // A card upright and centred on 0,0: its face, its back, or, laid face down, its back with the
    // face peeking through for the one player allowed to see it.
    let {
        cardId,
        width,
        height,
        faceDown = false
    }: { cardId?: number; width: number; height: number; faceDown?: boolean } = $props()
</script>

{#if cardId === undefined}
    <CardBack {width} {height} />
{:else if faceDown}
    <g opacity="0.55">
        {@render face(cardId)}
    </g>
    <g opacity="0.45"><CardBack {width} {height} /></g>
{:else}
    {@render face(cardId)}
{/if}

{#snippet face(id: number)}
    {#if isExtraCard(id)}
        <ExtraFace cardId={id} {width} {height} />
    {:else}
        <TarotFace cardId={id} {width} {height} />
    {/if}
{/snippet}
