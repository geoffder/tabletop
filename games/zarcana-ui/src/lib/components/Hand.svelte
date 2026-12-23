<script lang="ts">
    import { cardName } from '@tabletop/zarcana'
    import { cardSummary } from '$lib/model/names.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ZarcanaCard from './ZarcanaCard.svelte'

    // The player's hand along the foot of the table, beside the draw pile and the discards.
    const session = getGameSession()
    const faction = $derived(session.myFaction)
    const hand = $derived(faction?.hand ?? [])
    const lastDiscard = $derived(session.gameState.discard.at(-1))
    const live = $derived(session.choosing && !session.isViewingHistory)

    function tappable(cardId: number): boolean {
        if (!live) return false
        if (session.pickMode) return session.pickable(cardId)
        return session.canPlay
    }

    const WIDTH = 84
    const HEIGHT = 144
</script>

<div class="hand-area">
    <div class="hand" role="list">
        {#each hand as cardId (cardId)}
            <button
                type="button"
                class="card"
                class:picked={session.picks.includes(cardId)}
                class:live={tappable(cardId)}
                disabled={!tappable(cardId)}
                aria-label={cardName(cardId)}
                title={cardSummary(cardId)}
                onclick={() => session.tapHandCard(cardId)}
            >
                <svg
                    viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                    width={WIDTH}
                    height={HEIGHT}
                >
                    <ZarcanaCard {cardId} width={WIDTH} height={HEIGHT} />
                </svg>
            </button>
        {/each}
    </div>
    <div class="piles">
        <figure>
            <svg
                viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                width={WIDTH * 0.75}
                height={HEIGHT * 0.75}
            >
                {#if session.gameState.deck.remaining > 0}
                    <ZarcanaCard width={WIDTH} height={HEIGHT} />
                {/if}
            </svg>
            <figcaption>Draw · {session.gameState.deck.remaining}</figcaption>
        </figure>
        <figure>
            <svg
                viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                width={WIDTH * 0.75}
                height={HEIGHT * 0.75}
            >
                {#if lastDiscard !== undefined}
                    <ZarcanaCard cardId={lastDiscard} width={WIDTH} height={HEIGHT} />
                {/if}
            </svg>
            <figcaption>Discards · {session.gameState.discard.length}</figcaption>
        </figure>
    </div>
</div>

<style>
    .hand-area {
        display: flex;
        align-items: flex-end;
        justify-content: center;
        gap: 18px;
        padding: 6px 8px 4px;
        flex-wrap: wrap;
    }
    .hand {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
        justify-content: center;
    }
    .card {
        border-radius: 8px;
        transition: transform 0.15s;
        opacity: 0.92;
    }
    .card.live {
        cursor: pointer;
        opacity: 1;
        box-shadow: 0 0 0 2px rgb(94 240 255 / 0.55);
    }
    .card.live:hover {
        transform: translateY(-6px);
    }
    .card.picked {
        transform: translateY(-12px);
        box-shadow: 0 0 0 3px var(--zr-target);
    }
    .piles {
        display: flex;
        gap: 10px;
    }
    figure {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin: 0;
    }
    @media (max-width: 640px) {
        .hand-area {
            gap: 8px;
            flex-wrap: nowrap;
        }
        .hand {
            flex-wrap: nowrap;
            gap: 0;
        }
        .card + .card {
            margin-left: -14px;
        }
        .card svg {
            width: 54px;
            height: auto;
        }
        .piles svg {
            width: 40px;
            height: auto;
        }
    }
    figcaption {
        font-size: 11px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--zr-ink-quiet);
    }
</style>
