<script lang="ts">
    import { type CardId, emblemOf } from '@tabletop/alexandros'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { fanOf } from '$lib/board/fan.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'

    // The hand, held up in a fan with each emblem bunched together. A card chosen leaves it for the
    // place beside the prompt. Those the province chosen would cost are raised, and those among them a
    // guard could stand in for are ringed: a press keeps one and moves the guard.
    let { animator }: { animator: DockAnimator } = $props()

    const session = getGameSession()

    let width = $state(0)
    let cardWidth = $state(0)
    const fan = $derived(width > 0 && cardWidth > 0 ? fanOf(animator.hand, width, cardWidth) : [])

    const wanted = $derived(new Set(session.chosenProvince?.wanted ?? []))

    function use(cardId: CardId): { press: () => void; does: string } | undefined {
        if (!session.choicesShown) return undefined
        if (session.canMarchWith(cardId)) {
            return { press: () => session.chooseMarchCard(cardId), does: 'March with it' }
        }
        if (session.levying && session.canLevyWith(cardId)) {
            return { press: () => session.chooseLevyCard(cardId), does: 'Levy taxes with it' }
        }
        if (wanted.has(cardId) && session.chosenProvince?.spared.has(emblemOf(cardId))) {
            return {
                press: () => session.spareCard(cardId),
                does: 'Keep it and stand the guard there'
            }
        }
        return undefined
    }
    const choosing = $derived(session.choicesShown && (session.canMarch || session.levying))
</script>

<div class="hand" aria-label="Your hand" role="group" bind:clientWidth={width}>
    <span class="gauge" bind:clientWidth={cardWidth}></span>
    {#each fan as { cardId, x, y, turn } (cardId)}
        {@const usable = use(cardId)}
        {@const held = `${emblemOf(cardId)} card in hand`}
        <button
            type="button"
            class="held"
            class:away={animator.isAway(cardId)}
            class:ready={usable !== undefined}
            class:dim={choosing && usable === undefined}
            class:wanted={wanted.has(cardId)}
            style:transform={`translate(${x - cardWidth / 2}px, ${y}px) rotate(${turn}deg)`}
            disabled={usable === undefined}
            aria-label={usable ? `${held}. ${usable.does}` : held}
            onclick={usable?.press}
            {@attach animator.cardAt(cardId)}
        >
            <span class="face"><Card emblem={emblemOf(cardId)} /></span>
        </button>
    {/each}
</div>

<style>
    /* Room above for the arc of the fan, so its ends stay in the dock. */
    .hand {
        position: relative;
        width: 100%;
        height: calc(var(--sx-card) * 1.355 + 12px);
    }

    .gauge {
        position: absolute;
        width: var(--sx-card);
    }

    .held {
        position: absolute;
        top: 0;
        left: 0;
        width: var(--sx-card);
        aspect-ratio: 62 / 84;
        border-radius: 10%;
        transition: transform 0.2s ease-out;
    }

    /* Raised on its own while the button stays where the card was, so a pointer at its foot does
       not lose it. */
    .face {
        position: relative;
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 10%;
        box-shadow: -2px 1px 4px rgb(29 21 18 / 0.45);
        pointer-events: none;
        transition: transform 0.14s ease-out;
    }

    .away {
        visibility: hidden;
    }

    .ready {
        cursor: pointer;
    }

    .ready .face {
        box-shadow:
            0 0 0 1.5px var(--sx-mark),
            -2px 1px 5px 1px rgb(29 21 18 / 0.6);
    }

    .dim .face::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 10%;
        background: rgb(29 21 18 / 0.42);
    }

    .wanted .face {
        box-shadow:
            0 0 0 2px var(--sx-slip),
            -2px 1px 5px 1px rgb(29 21 18 / 0.6);
        transform: translateY(var(--sx-raise, -14%));
    }

    .wanted.ready .face {
        box-shadow:
            0 0 0 2.5px var(--sx-mark),
            -2px 1px 5px 1px rgb(29 21 18 / 0.6);
    }

    .held:focus-visible {
        z-index: 1;
        outline: none;
    }

    .held:focus-visible .face {
        outline: 3px solid var(--sx-mark);
        outline-offset: 2px;
        transform: translateY(-16%);
    }

    @media (hover: hover) {
        .ready:hover .face {
            transform: translateY(-16%);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .held,
        .face {
            transition: none;
        }
    }
</style>
