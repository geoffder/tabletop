<script lang="ts">
    import { cardName } from '@tabletop/gnostica'
    import CardDrawing from './CardDrawing.svelte'

    // A card held or shown in a strip: a tarot card upright, raised when chosen.
    let {
        cardId,
        plain,
        choosable = false,
        chosen = false,
        dimmed = false,
        onclick
    }: {
        cardId: number
        plain: boolean
        choosable?: boolean
        chosen?: boolean
        dimmed?: boolean
        onclick?: () => void
    } = $props()
</script>

<button
    type="button"
    class="hand-card"
    class:choosable
    class:chosen
    class:dimmed
    aria-disabled={!choosable}
    aria-label={cardName(cardId)}
    title={cardName(cardId)}
    onclick={() => {
        if (choosable) onclick?.()
    }}
>
    <svg viewBox="-72 -122 144 244" aria-hidden="true">
        <CardDrawing {cardId} width={140} height={240} {plain} />
    </svg>
</button>

<style>
    .hand-card {
        display: block;
        width: var(--gn-card-width, 64px);
        aspect-ratio: 144 / 244;
        padding: 0;
        border: none;
        background: none;
        transition: transform 0.15s ease;
        filter: drop-shadow(0 3px 4px rgb(0 0 0 / 0.45));
    }

    .hand-card svg {
        display: block;
        width: 100%;
        height: 100%;
    }

    .hand-card.choosable {
        cursor: pointer;
    }

    .hand-card.choosable svg {
        outline: 2px solid var(--gn-mark);
        outline-offset: -1px;
        border-radius: 6px;
    }

    .hand-card.chosen {
        transform: translateY(-10px);
    }

    .hand-card.chosen svg {
        outline-color: var(--gn-target);
        outline-width: 3px;
    }

    .hand-card.dimmed {
        opacity: 0.55;
    }

    @media (hover: hover) {
        .hand-card.choosable:hover {
            transform: translateY(-5px);
        }

        .hand-card.chosen:hover {
            transform: translateY(-10px);
        }
    }
</style>
