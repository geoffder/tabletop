<script lang="ts">
    import { type CardId, emblemOf } from '@tabletop/alexandros'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import Count from './Count.svelte'

    // The deck and the two cards face up beside it, laid flat.
    let { animator }: { animator: DockAnimator } = $props()

    const session = getGameSession()

    function use(cardId: CardId): { press: () => void; label: string } | undefined {
        const emblem = emblemOf(cardId)
        if (!session.choicesShown) return undefined
        if (session.canMarchWith(cardId)) {
            return {
                press: () => session.chooseMarchCard(cardId),
                label: `March with the ${emblem}`
            }
        }
        if (session.canTake) {
            return { press: () => session.takeCard(cardId), label: `Take the ${emblem}` }
        }
        return undefined
    }
    const drawing = $derived(session.choicesShown && session.canDraw)
    const left = $derived(session.gameState.deck.count())
    // The cards seen round the top one, each laid down a little turned, fewer as the deck runs out.
    const LEANS = [-3, 7, -6]
    const under = $derived(
        LEANS.slice(LEANS.length - Math.min(LEANS.length, Math.max(0, left - 1)))
    )
</script>

<div class="market">
    <button
        type="button"
        class="slot deck"
        class:ready={drawing}
        class:gap={left === 0}
        disabled={!drawing}
        aria-label={`Draw from the deck, ${left} left`}
        onclick={() => session.drawCard()}
    >
        <span class="face pile" {@attach animator.deckAt}>
            {#each under as lean (lean)}
                <span class="under" style:--lean={`${lean}deg`}><Card /></span>
            {/each}
            {#if left > 0}<span class="top"><Card /></span>{/if}
        </span>
        <span class="count"><Count value={left} /></span>
    </button>
    {#each animator.market as cardId, place (place)}
        {@const shown = cardId !== null && !animator.isAway(cardId)}
        {@const usable = shown ? use(cardId) : undefined}
        <button
            type="button"
            class="slot"
            class:gap={!shown}
            class:ready={usable !== undefined}
            disabled={usable === undefined}
            aria-label={shown ? (usable?.label ?? `${emblemOf(cardId)} card, face up`) : 'No card'}
            onclick={usable?.press}
            {@attach animator.placeAt(place)}
        >
            {#if shown}<span class="face"><Card emblem={emblemOf(cardId)} /></span>{/if}
        </button>
    {/each}
</div>

<style>
    .market {
        display: flex;
        gap: var(--sx-card-gap);
    }

    .slot {
        position: relative;
        width: var(--sx-card);
        aspect-ratio: 62 / 84;
        border-radius: 10%;
    }

    .face {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 10%;
        transition: transform 0.14s ease-out;
    }

    .face:not(.pile) {
        box-shadow: 0 2px 4px rgb(29 21 18 / 0.5);
    }

    /* A pile apart from the two cards that lie singly beside it. */
    .deck {
        margin-right: var(--sx-pile-room, 14px);
    }

    .pile {
        position: relative;
    }

    .top,
    .under {
        position: absolute;
        inset: 0;
        border-radius: 10%;
        box-shadow: 0 1px 2px rgb(29 21 18 / 0.5);
    }

    .under {
        transform: rotate(var(--lean));
    }

    .gap {
        box-shadow: inset 0 0 0 1.5px rgb(29 21 18 / 0.45);
        background: rgb(29 21 18 / 0.14);
    }

    .count {
        position: absolute;
        top: -7px;
        right: -9px;
    }

    .ready {
        cursor: pointer;
    }

    .ready .face:not(.pile) {
        box-shadow:
            0 0 0 2px var(--sx-mark),
            0 2px 5px 2px rgb(29 21 18 / 0.55);
    }

    /* Ringed on its own edge, so the pile still shows round it. */
    .ready .top::after {
        content: '';
        position: absolute;
        inset: 0;
        border: 2.5px solid var(--sx-mark);
        border-radius: 10%;
    }

    .slot:focus-visible {
        outline: 3px solid var(--sx-mark);
        outline-offset: 3px;
    }

    @media (hover: hover) {
        .ready:hover .face {
            transform: translateY(-4px);
        }
    }
</style>
