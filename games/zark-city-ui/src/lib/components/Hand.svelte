<script lang="ts">
    import { cardName } from '@tabletop/zark-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ZarkCard from './ZarkCard.svelte'

    // The player's hand along the foot of the table, beside the draw pile and the discards.
    const session = getGameSession()
    const hand = $derived(session.myFaction?.hand ?? [])
    const lastDiscard = $derived(session.gameState.discard.at(-1))
    const live = $derived(session.choosing && !session.isViewingHistory)
    const WIDTH = 96
    const HEIGHT = 96
</script>

<div class="hand-area">
    <div class="hand" role="list">
        {#each hand as cardId (cardId)}
            {@const tappable = live && session.pickable(cardId)}
            <button
                type="button"
                class="card"
                class:picked={session.picks.includes(cardId)}
                class:live={tappable}
                disabled={!tappable}
                aria-label={cardName(cardId)}
                title={cardName(cardId)}
                onclick={() => session.tapHandCard(cardId)}
            >
                <svg
                    viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                    width={WIDTH}
                    height={HEIGHT}
                >
                    <ZarkCard
                        {cardId}
                        width={WIDTH}
                        height={HEIGHT}
                        minimal={session.minimalFaces}
                    />
                </svg>
            </button>
        {/each}
    </div>
    <div class="piles">
        <figure>
            <button
                type="button"
                class="deck"
                class:live={live && session.canDrawCard}
                disabled={!(live && session.canDrawCard)}
                aria-label="Draw a card"
                onclick={() => session.drawCard()}
            >
                <svg
                    viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                    width={WIDTH * 0.8}
                    height={HEIGHT * 0.8}
                >
                    {#if session.gameState.deck.remaining > 0}
                        <ZarkCard width={WIDTH} height={HEIGHT} />
                    {/if}
                </svg>
            </button>
            <figcaption>Draw · {session.gameState.deck.remaining}</figcaption>
        </figure>
        <figure>
            <svg
                viewBox="{-WIDTH / 2} {-HEIGHT / 2} {WIDTH} {HEIGHT}"
                width={WIDTH * 0.8}
                height={HEIGHT * 0.8}
            >
                {#if lastDiscard !== undefined}
                    <ZarkCard
                        cardId={lastDiscard}
                        width={WIDTH}
                        height={HEIGHT}
                        minimal={session.minimalFaces}
                    />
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
    .card,
    .deck {
        border-radius: 8px;
        transition: transform 0.15s;
    }
    .card.live,
    .deck.live {
        cursor: pointer;
        box-shadow: 0 0 0 2px rgb(94 240 255 / 0.55);
    }
    .card.live:hover {
        transform: translateY(-6px);
    }
    .card.picked {
        transform: translateY(-12px);
        box-shadow: 0 0 0 3px var(--zc-target);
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
        color: var(--zc-ink-quiet);
    }
</style>
