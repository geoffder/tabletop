<script lang="ts">
    import { cardName } from '@tabletop/gnostica'
    import { coinSlots, coinSpots } from '$lib/board/coins.js'
    import CardDrawing from './CardDrawing.svelte'

    // A card held or shown in a strip: a tarot card upright, raised when chosen. Its coins run
    // down its left edge from the top corner, so they show while the card on its right overlaps
    // it, as in a fanned hand; hovering lifts it clear to read.
    let {
        cardId,
        plain,
        pipNames = true,
        choosable = false,
        chosen = false,
        offered = false,
        dimmed = false,
        liftable = true,
        lifted = false,
        onclick
    }: {
        cardId: number
        plain: boolean
        // Whether a pip card shows a name banner, which its tarot art lacks.
        pipNames?: boolean
        choosable?: boolean
        chosen?: boolean
        // Raised as one of the cards a tap may choose, while the others stay down.
        offered?: boolean
        dimmed?: boolean
        // Whether hovering lifts it.
        liftable?: boolean
        // Lifted as hovering would, as by a tap where there is no hover.
        lifted?: boolean
        onclick?: () => void
    } = $props()

    // Where and as large as on the table.
    const coins = $derived(coinSpots({ width: 140, height: 240 }, coinSlots(cardId).length))
</script>

<!-- The face lifts on hover while the hit area stays where the card sits, so the pointer moves
     on to a neighbour as soon as it leaves the card's own place in the fan. -->
<div
    class="hand-card"
    class:choosable
    class:chosen
    class:offered
    class:dimmed
    class:liftable
    class:lifted
>
    <div class="face" aria-hidden="true">
        <svg viewBox="-72 -122 144 244">
            <CardDrawing {cardId} width={140} height={240} {plain} {pipNames} {coins} />
        </svg>
    </div>
    <button
        type="button"
        class="hit"
        aria-disabled={!choosable}
        aria-label={cardName(cardId)}
        onclick={() => {
            if (choosable) onclick?.()
        }}
    ></button>
</div>

<style>
    .hand-card {
        position: relative;
        width: var(--gn-card-width, 64px);
        aspect-ratio: 144 / 244;
    }

    .face,
    .hit {
        transform: translateY(var(--drop, 0px)) rotate(var(--tilt, 0deg));
        transform-origin: 50% 100%;
    }

    .face {
        position: relative;
        height: 100%;
        pointer-events: none;
        transition: transform 0.15s ease;
    }

    /* A box shadow rather than a drop-shadow filter, and nothing clipped to the rounded corners
       (the svg's own overflow: hidden with the border radius), which the art inside rounds
       itself: Firefox draws a tilted card with a filter or a rounded clip flat, then turns the
       picture, blurring it, where otherwise it draws the card where it sits. */
    .face svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        border-radius: 6px;
        box-shadow: var(--gn-card-shadow, 0 3px 4px -1px rgb(0 0 0 / 0.45));
    }

    /* Firefox samples a turned image coarsely, blurring the art of every tilted card, unless
       asked to draw it smooth. */
    .face svg :global(image) {
        image-rendering: smooth;
    }

    /* Above every face, lifted or not; a later card's covers the part of the one before that
       the later card's face covers. */
    .hit {
        position: absolute;
        inset: 0;
        z-index: 6;
        padding: 0;
        border: none;
        border-radius: 6px;
        background: none;
    }

    .hit:focus-visible {
        outline: 2px solid white;
    }

    .choosable .hit {
        cursor: pointer;
    }

    .choosable .face svg {
        outline: 2px solid var(--gn-mark);
        outline-offset: -1px;
    }

    .chosen .face,
    .offered .face {
        transform: translateY(calc(var(--drop, 0px) - 12%)) rotate(var(--tilt, 0deg));
    }

    /* Offered, a card is marked in the cyan of every choice, thicker and raised; once picked, in
       the amber of what is chosen. */
    .offered .face svg {
        outline-color: var(--gn-mark);
        outline-width: 3px;
    }

    .chosen .face svg {
        outline-color: var(--gn-target);
        outline-width: 3px;
    }

    .dimmed .face {
        opacity: 0.55;
    }

    /* How far a lifted face rises and grows: --gn-lift-rise and --gn-lift-scale. */
    .liftable.lifted .face {
        z-index: 5;
        transform: translateY(var(--gn-lift-rise, -30%)) scale(var(--gn-lift-scale, 1.12));
    }

    @media (hover: hover) {
        .liftable:has(.hit:hover) .face {
            z-index: 5;
            transform: translateY(var(--gn-lift-rise, -30%)) scale(var(--gn-lift-scale, 1.12));
        }

        /* An offered card lifts clear of the card in play above the hand, to read before it is
           chosen; faces take no taps, so it hides no other card's tap area. */
        .offered.liftable:has(.hit:hover) .face {
            z-index: 21;
        }

        /* Reaching up into the lifted face keeps it lifted. */
        .liftable .hit:hover {
            top: calc(var(--gn-lift-rise, -30%) - 4%);
        }
    }
</style>
