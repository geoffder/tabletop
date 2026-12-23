<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { sizeName } from '@tabletop/card-territory'
    import { cardName, MachineState } from '@tabletop/zark-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const live = $derived(session.choosing && !session.isViewingHistory)
    const mine = $derived(
        session.myFaction !== undefined &&
            state.activePlayerIds.includes(session.myFaction.playerId)
    )
</script>

<div class="panel">
    {#if session.isViewingHistory}
        <p class="prompt">Looking back through the game.</p>
    {:else if state.result}
        <p class="prompt">
            {#each state.winningPlayerIds as playerId (playerId)}<PlayerName {playerId} />{/each} holds
            a power block and wins!
        </p>
    {:else if session.canBid}
        <p class="prompt">Choose a number card face down for first place.</p>
        <div class="buttons">
            <button disabled={!live || session.picks.length !== 1} onclick={() => session.bid()}>
                {session.picks[0] === undefined ? 'Choose' : `Choose ${cardName(session.picks[0])}`}
            </button>
        </div>
    {:else if state.machineState === MachineState.Bidding}
        <p class="prompt">Waiting for the others to choose their cards.</p>
    {:else if !mine}
        <p class="prompt">Waiting for <PlayerName playerId={state.activePlayerIds[0]} />.</p>
    {:else if session.canPlaceStarter}
        <p class="prompt">Lay your starting card beside any card.</p>
    {:else if session.canDrawCard}
        <p class="prompt">Your turn begins with a card from the draw pile.</p>
        <div class="buttons">
            <button disabled={!live} onclick={() => session.drawCard()}>Draw a card</button>
        </div>
    {:else if session.canDiscard}
        <p class="prompt">
            Discard down to six: choose {session.excess} card{session.excess > 1 ? 's' : ''}.
        </p>
        <div class="buttons">
            <button
                disabled={!live || session.picks.length !== session.excess}
                onclick={() => session.discard()}>Discard</button
            >
        </div>
    {:else if session.victim !== undefined}
        <p class="prompt">Spend the cards picked on that pyramid:</p>
        <div class="buttons">
            <button disabled={!live} onclick={() => session.attack()}>Demolish it</button>
            {#each session.convertSizes as size (size)}
                <button disabled={!live} onclick={() => session.attack(size)}
                    >Convert to your {sizeName(size)}</button
                >
            {/each}
        </div>
    {:else if session.pickedFor === 'build'}
        <p class="prompt">Tap a marked space to build {cardName(session.picks[0] ?? 0)}.</p>
    {:else if session.pickedFor === 'fly'}
        <p class="prompt">
            {session.selectedSpace === undefined
                ? 'Tap a card you occupy to fly it, or pick face cards to attack.'
                : 'Tap where to fly it.'}
        </p>
    {:else if session.pickedFor === 'attack'}
        <p class="prompt">Tap a pyramid in reach to attack, or pick more cards.</p>
    {:else if session.selectedPiece !== undefined}
        <p class="prompt">Tap a card beside it to move there, or:</p>
        <div class="buttons">
            <button disabled={!live || !session.canGrowSelected} onclick={() => session.grow()}
                >Grow</button
            >
            <button disabled={!live || !session.canSpawnSelected} onclick={() => session.spawn()}
                >Spawn a small here</button
            >
        </div>
    {:else}
        <p class="prompt">
            {session.canHatch
                ? 'You have no pyramids: pick a number card to hatch a new card, or draw.'
                : 'Pick a card from your hand to build, fly or attack, tap a pyramid of yours, or draw.'}
        </p>
        <div class="buttons">
            <button disabled={!live} onclick={() => session.drawMore()}>Draw three more</button>
        </div>
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        color: var(--zc-ink);
        text-align: center;
    }
    .prompt {
        font-size: 15px;
    }
    .buttons {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        justify-content: center;
    }
    button {
        border: 1px solid var(--zc-panel-edge);
        background: var(--zc-panel);
        color: var(--zc-ink);
        border-radius: 8px;
        padding: 4px 10px;
        font-size: 14px;
    }
    button:hover:not(:disabled) {
        background: var(--zc-panel-hover);
    }
    button:disabled {
        opacity: 0.45;
    }
</style>
