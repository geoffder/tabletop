<script lang="ts">
    import { type CardId, emblemOf } from '@tabletop/alexandros'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'

    // The deck and the two cards face up beside it.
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
</script>

<div class="market">
    <button
        type="button"
        class="slot"
        class:ready={drawing}
        disabled={!drawing}
        aria-label={`Draw from the deck, ${session.gameState.deck.count()} left`}
        onclick={() => session.drawCard()}
        {@attach animator.deckAt}
    >
        <Card />
        <span class="left">{session.gameState.deck.count()}</span>
    </button>
    {#each animator.market as cardId, place (place)}
        {@const usable = cardId === null ? undefined : use(cardId)}
        {@const chosen = cardId !== null && session.chosenCard === cardId}
        <button
            type="button"
            class="slot"
            class:gap={cardId === null}
            class:ready={usable !== undefined}
            class:chosen
            disabled={usable === undefined}
            aria-label={cardId === null
                ? 'No card'
                : (usable?.label ?? `${emblemOf(cardId)} card, face up`)}
            aria-pressed={usable && session.canMarch ? chosen : undefined}
            onclick={usable?.press}
            {@attach animator.placeAt(place)}
        >
            {#if cardId !== null}<Card emblem={emblemOf(cardId)} />{/if}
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

    .gap {
        box-shadow: inset 0 0 0 1.5px rgb(29 21 18 / 0.45);
        background: rgb(29 21 18 / 0.14);
    }

    .left {
        position: absolute;
        inset: auto 0 6%;
        color: var(--sx-slip);
        font-size: calc(var(--sx-card) * 0.25);
        font-weight: 700;
        line-height: 1;
        text-align: center;
        text-shadow: 0 1px 2px var(--sx-ink);
    }

    .ready {
        box-shadow:
            0 0 0 1px var(--sx-ink),
            0 0 0 3px var(--sx-mark);
        cursor: pointer;
    }

    .ready.chosen {
        box-shadow:
            0 0 0 1px var(--sx-ink),
            0 0 0 5px var(--sx-mark),
            0 0 0 7px var(--sx-ink);
        transform: translateY(-5px);
    }

    .slot:focus-visible {
        outline: 3px solid var(--sx-mark);
        outline-offset: 3px;
    }

    @media (hover: hover) {
        .ready:not(.chosen):hover {
            transform: translateY(-3px);
        }
    }
</style>
