<script lang="ts">
    import { CunningCard } from '@tabletop/king-is-dead'
    import { type CardAnimator, heldKey } from '$lib/animators/cardAnimator.svelte.js'
    import { fanOf } from '$lib/board/fan.js'
    import { CARD_NAMES } from '$lib/model/describe.js'
    import type { HeldCard } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'

    // The hand, held up in a fan, or laid out in rows where there is the height for it. A card
    // chosen rises out of it until it is played or let go.
    let {
        hand,
        animator,
        laidOut = false
    }: { hand: readonly HeldCard[]; animator: CardAnimator; laidOut?: boolean } = $props()

    const session = getGameSession()

    let width = $state(0)
    let cardWidth = $state(0)
    const cards = $derived(hand.filter((held) => heldKey(held) !== animator.gone))
    const fan = $derived(
        width > 0 && cardWidth > 0
            ? fanOf(
                  cards.map(({ copy }) => copy > 0),
                  width,
                  cardWidth
              )
            : []
    )
    const raised = $derived(session.chosenCard ?? session.cardRead)

    // Of two alike, the one on top is taken.
    function isRaised({ card, copy }: HeldCard): boolean {
        return card === raised && copy === cards.filter((held) => held.card === card).length - 1
    }

    function label({ card }: HeldCard): string {
        if (!session.canPlay || card === CunningCard.Plot) return `Read ${CARD_NAMES[card]}`
        return card === session.chosenCard
            ? `Put ${CARD_NAMES[card]} back`
            : `Play ${CARD_NAMES[card]}`
    }
</script>

<div
    class="hand"
    class:laid-out={laidOut}
    aria-label="Your hand"
    role="group"
    bind:clientWidth={width}
>
    <span class="gauge" bind:clientWidth={cardWidth}></span>
    {#each cards as held, index (heldKey(held))}
        {@const place = fan[index]}
        <button
            type="button"
            class="held"
            class:raised={isRaised(held)}
            class:ready={session.canPlay && held.card !== CunningCard.Plot}
            class:dim={session.chosenCard !== undefined && !isRaised(held)}
            style:transform={laidOut || place === undefined
                ? undefined
                : `translate(${place.x - cardWidth / 2}px, ${place.y}px) rotate(${place.turn}deg)`}
            aria-label={label(held)}
            aria-pressed={isRaised(held)}
            onclick={() => session.chooseCard(held.card)}
            {@attach animator.cardAt(heldKey(held))}
        >
            <span class="face"><CardFace card={held.card} /></span>
        </button>
    {/each}
</div>

<style>
    .hand {
        position: relative;
        width: 100%;
        /* With room for the ends of the fan, which hang lowest. */
        height: calc(var(--kd-card) * 1.32 + 16px);
    }

    .hand.laid-out {
        display: flex;
        flex-wrap: wrap;
        align-content: flex-start;
        justify-content: center;
        gap: 10px;
        height: auto;
    }

    .gauge {
        position: absolute;
        width: var(--kd-card);
    }

    .held {
        position: absolute;
        top: 2px;
        left: 0;
        width: var(--kd-card);
        aspect-ratio: 100 / 132;
        border-radius: 7.5% / 5.7%;
        cursor: pointer;
        transition: transform 0.2s ease-out;
    }

    .laid-out .held {
        position: relative;
        top: 0;
    }

    /* Raised on its own while the button stays where the card was, so a pointer at its foot does
       not lose it. */
    .face {
        position: relative;
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 7.5% / 5.7%;
        box-shadow: 0 2px 5px rgb(18 6 8 / 0.6);
        pointer-events: none;
        transition: transform 0.16s ease-out;
    }

    .dim .face::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 7.5% / 5.7%;
        background: rgb(34 13 16 / 0.5);
    }

    .raised {
        z-index: 1;
    }

    .raised .face {
        box-shadow:
            0 0 0 2.5px var(--kd-mark),
            0 6px 12px rgb(18 6 8 / 0.7);
        transform: translateY(-11px) scale(1.06);
    }

    .laid-out .raised .face {
        transform: scale(1.05);
    }

    .held:focus-visible {
        z-index: 2;
        outline: none;
    }

    .held:focus-visible .face {
        outline: 3px solid var(--kd-mark);
        outline-offset: 2px;
    }

    @media (hover: hover) {
        .hand:not(.laid-out) .held:not(.raised):hover .face {
            transform: translateY(-7px);
        }

        .laid-out .held:not(.raised):hover .face {
            transform: scale(1.03);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .held,
        .face {
            transition: none;
        }
    }
</style>
