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
    // The edges of the cards under the top one, fewer as the deck runs out.
    const under = $derived(left > 20 ? 3 : left > 8 ? 2 : left > 1 ? 1 : 0)
    const edges = $derived(
        Array.from({ length: under }, (_, index) => {
            const foot = (index + 1) * 2.2
            return `0 ${foot - 0.7}px 0 var(--sx-slip), 0 ${foot}px 0 var(--sx-ink), `
        }).join('')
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
            {#if left > 0}<span
                    class="top"
                    style:box-shadow={`${edges}0 ${under * 2.2 + 2}px 4px rgb(29 21 18 / 0.5)`}
                    ><Card /></span
                >{/if}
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

    /* Squared up, so the cards under the top one show as their edges along its foot. */
    .top {
        position: absolute;
        inset: 0;
        border-radius: 10%;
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
