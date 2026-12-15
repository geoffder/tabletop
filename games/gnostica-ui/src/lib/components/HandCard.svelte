<script lang="ts">
    import { cardName } from '@tabletop/gnostica'
    import { coinSlots } from '$lib/board/coins.js'
    import CardDrawing from './CardDrawing.svelte'

    // A card held or shown in a strip: a tarot card upright, raised when chosen. Its coins run
    // down its left edge from the top corner, so they show while the card on its right overlaps
    // it, as in a fanned hand; hovering lifts it clear to read.
    let {
        cardId,
        plain,
        choosable = false,
        chosen = false,
        dimmed = false,
        liftable = true,
        onclick
    }: {
        cardId: number
        plain: boolean
        choosable?: boolean
        chosen?: boolean
        dimmed?: boolean
        // Whether hovering lifts it.
        liftable?: boolean
        onclick?: () => void
    } = $props()

    const RADIUS = 17
    const coins = $derived(
        coinSlots(cardId).map((_, index) => ({
            x: -70 + RADIUS * 1.25,
            y: -120 + RADIUS * (1.25 + index * 2.05)
        }))
    )
</script>

<button
    type="button"
    class="hand-card"
    class:choosable
    class:chosen
    class:dimmed
    class:liftable
    aria-disabled={!choosable}
    aria-label={cardName(cardId)}
    title={cardName(cardId)}
    onclick={() => {
        if (choosable) onclick?.()
    }}
>
    <svg viewBox="-72 -122 144 244" aria-hidden="true">
        <CardDrawing {cardId} width={140} height={240} {plain} {coins} coinRadius={RADIUS} />
    </svg>
</button>

<style>
    .hand-card {
        position: relative;
        display: block;
        width: var(--gn-card-width, 64px);
        aspect-ratio: 144 / 244;
        padding: 0;
        border: none;
        background: none;
        transform: translateY(var(--drop, 0px)) rotate(var(--tilt, 0deg));
        transform-origin: 50% 100%;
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
        transform: translateY(calc(var(--drop, 0px) - 12%)) rotate(var(--tilt, 0deg));
    }

    .hand-card.chosen svg {
        outline-color: var(--gn-target);
        outline-width: 3px;
    }

    .hand-card.dimmed {
        opacity: 0.55;
    }

    @media (hover: hover) {
        .hand-card.liftable:hover {
            z-index: 5;
            transform: translateY(-30%) scale(1.12);
        }
    }
</style>
