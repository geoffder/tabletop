<script lang="ts">
    import { MachineState } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { factionLabel } from '$lib/model/names.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'
    import HandCard from './HandCard.svelte'

    // Along the bottom of the table: the hand, the bid cards waiting to be taken, the piles.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const faction = $derived(session.shownHandFaction)
    const hand = $derived(faction?.hand ?? [])
    const acting = $derived(session.actingFaction?.id === faction?.id && faction !== undefined)
    const takingBids = $derived(state.machineState === MachineState.TakingBidCards)
    const topDiscard = $derived(state.discard.at(-1))
    const swatch = $derived(
        faction ? (gnosticaPlayerColorPalette[faction.color]?.fill ?? faction.color) : undefined
    )
</script>

<div class="fit">
    <div class="strip">
        {#if faction}
            <div class="hand" aria-label="Your hand">
                <span class="owner" style:--swatch={swatch}>
                    {session.myFactions.length > 1
                        ? factionLabel(session, faction.id)
                        : 'Your hand'}
                </span>
                <div class="cards">
                    {#each hand as cardId (cardId)}
                        <HandCard
                            {cardId}
                            plain={session.plainFaces}
                            choosable={acting && session.playableCards.has(cardId)}
                            chosen={acting && session.picks.includes(cardId)}
                            onclick={() => session.tapHandCard(cardId)}
                        />
                    {/each}
                    {#if hand.length === 0}
                        <span class="empty">No cards</span>
                    {/if}
                </div>
            </div>
        {/if}
        {#if session.recallLimit > 0}
            <div class="pool" aria-label="Discard pile">
                <span class="owner">Discards: take up to {session.recallLimit}</span>
                <div class="cards discards">
                    {#each state.discard as cardId (cardId)}
                        <HandCard
                            {cardId}
                            plain={session.plainFaces}
                            choosable
                            chosen={session.picks.includes(cardId)}
                            onclick={() => session.tapDiscard(cardId)}
                        />
                    {/each}
                </div>
            </div>
        {/if}
        {#if takingBids && state.bidPool.length > 0}
            <div class="pool" aria-label="Bid cards">
                <span class="owner">Bid cards</span>
                <div class="cards">
                    {#each state.bidPool as cardId (cardId)}
                        <HandCard
                            {cardId}
                            plain={session.plainFaces}
                            choosable={session.canTakeBidCards}
                            chosen={session.picks.includes(cardId)}
                            onclick={() => session.tapPoolCard(cardId)}
                        />
                    {/each}
                </div>
            </div>
        {/if}
        <div class="piles">
            <div class="pile" title="Draw pile, {state.deck.remaining} cards">
                <div class="back"><span>{state.deck.remaining}</span></div>
                <span class="caption">Draw</span>
            </div>
            <div class="pile" title="Discard pile, {state.discard.length} cards">
                {#if topDiscard !== undefined}
                    <HandCard cardId={topDiscard} plain={session.plainFaces} />
                {:else}
                    <div class="empty-pile"></div>
                {/if}
                <span class="count">{state.discard.length}</span>
                <span class="caption">Discards</span>
            </div>
        </div>
    </div>
</div>

<style>
    .fit {
        container-type: inline-size;
    }

    .strip {
        --gn-card-width: min(66px, calc((100cqi - 120px) / 8.2));
        display: flex;
        align-items: flex-end;
        justify-content: center;
        gap: 14px;
        padding: 14px 8px 6px;
    }

    .hand,
    .pool {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .cards {
        display: flex;
        align-items: flex-end;
        gap: 5px;
        min-height: calc(var(--gn-card-width) * 244 / 144);
    }

    .discards {
        max-width: 60cqi;
        overflow-x: auto;
        padding-top: 12px;
    }

    .owner {
        font-size: 11px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--gn-table-ink-quiet);
    }

    .owner::before {
        content: '';
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 5px;
        border-radius: 2px;
        background: var(--swatch, transparent);
        vertical-align: 0;
    }

    .empty {
        align-self: center;
        font-size: 13px;
        color: var(--gn-table-ink-quiet);
    }

    .piles {
        display: flex;
        gap: 10px;
        padding-left: 12px;
        border-left: 1px solid var(--gn-panel-rule);
    }

    .pile {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        width: var(--gn-card-width);
    }

    .count {
        position: absolute;
        right: -6px;
        top: -6px;
        min-width: 20px;
        padding: 0 4px;
        border-radius: 10px;
        background: var(--gn-panel);
        box-shadow: inset 0 0 0 1px var(--gn-panel-edge);
        font-size: 12px;
        font-weight: 600;
        text-align: center;
        color: var(--gn-ink);
    }

    .back,
    .empty-pile {
        width: var(--gn-card-width);
        aspect-ratio: 144 / 244;
        border-radius: 6px;
    }

    .back {
        display: grid;
        place-items: center;
        background:
            radial-gradient(circle at 50% 45%, #6b4fa6 0 18%, transparent 19%),
            repeating-linear-gradient(45deg, #3a2a62 0 6px, #2c1f4c 6px 12px);
        border: 2px solid var(--gn-gold);
        box-shadow: 0 3px 6px rgb(0 0 0 / 0.45);
        color: var(--gn-ink);
        font-weight: 700;
    }

    .empty-pile {
        border: 1.5px dashed var(--gn-panel-rule);
    }

    .caption {
        font-size: 10px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        white-space: nowrap;
        color: var(--gn-table-ink-quiet);
    }

    @media (max-width: 639px) {
        .strip {
            --gn-card-width: min(48px, calc((100cqi - 56px) / 8.6));
            gap: 8px;
            padding: 10px 4px 4px;
        }

        .piles {
            gap: 6px;
            padding-left: 8px;
        }

        .caption {
            font-size: 9px;
            letter-spacing: 0.04em;
        }

        .cards {
            gap: 3px;
        }
    }
</style>
