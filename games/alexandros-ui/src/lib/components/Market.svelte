<script lang="ts">
    import { type CardId, emblemOf } from '@tabletop/alexandros'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'

    // The deck and the two cards face up beside it, laid flat and squared up.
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
</script>

<div class="market">
    <span class="title" aria-hidden="true">Deck</span>
    <span class="title up" aria-hidden="true">Face up</span>
    <button
        type="button"
        class="slot deck"
        class:ready={drawing}
        style:--thick={`${Math.min(5, Math.ceil(left / 8))}px`}
        disabled={!drawing}
        aria-label={`Draw from the deck, ${left} left`}
        onclick={() => session.drawCard()}
    >
        <span class="face" {@attach animator.deckAt}><Card /></span>
        <span class="left">{left}</span>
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
        display: grid;
        grid-template-columns: repeat(3, var(--sx-card));
        gap: 3px var(--sx-card-gap);
    }

    .title {
        font-size: 14px;
        font-weight: 700;
        line-height: 1;
        text-align: center;
        white-space: nowrap;
    }

    .up {
        grid-column: 2 / 4;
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

    /* As thick as the cards left in it. */
    .deck {
        box-shadow:
            0 calc(var(--thick) * 0.5) 0 0 #dd9259,
            0 var(--thick) 0 0 var(--sx-ink);
    }

    .gap {
        box-shadow: inset 0 0 0 1.5px rgb(29 21 18 / 0.45);
        background: rgb(29 21 18 / 0.14);
    }

    .left {
        position: absolute;
        inset: auto 0 6%;
        color: var(--sx-slip);
        font-size: max(13px, calc(var(--sx-card) * 0.27));
        font-weight: 700;
        line-height: 1;
        text-align: center;
        text-shadow: 0 1px 2px var(--sx-ink);
    }

    .ready {
        cursor: pointer;
    }

    .ready .face {
        box-shadow:
            0 0 0 1px var(--sx-ink),
            0 0 0 3px var(--sx-mark);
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
