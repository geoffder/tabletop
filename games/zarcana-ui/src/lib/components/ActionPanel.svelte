<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { cardName, MachineState } from '@tabletop/zarcana'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { powerName } from '$lib/model/names.js'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const frame = $derived(state.currentFrame())
    const live = $derived(session.choosing && !session.isViewingHistory)
    const drawCounts = $derived(Array.from({ length: session.drawRoom }, (_, index) => index + 1))
</script>

<div class="panel">
    {#if session.isViewingHistory}
        <p class="prompt">Looking back through the game.</p>
    {:else if state.result}
        <p class="prompt">
            {#each state.winningPlayerIds as playerId, index (playerId)}
                {#if index > 0}<span> and </span>{/if}<PlayerName {playerId} />
            {/each}
            {state.winningPlayerIds.length > 1 ? ' share the win' : ' wins'}
        </p>
        <p class="scores">
            {#each state.factions as faction (faction.id)}
                <span><PlayerName playerId={faction.playerId} />: {state.scoreOf(faction.id)}</span>
            {/each}
        </p>
    {:else if session.canBid}
        <p class="prompt">
            {state.mandatoryBids
                ? 'Bid again: choose a card for first place.'
                : 'Hold out a card for first place, or hold back.'}
        </p>
        <div class="buttons">
            <button
                disabled={!live || session.picks.length !== 1}
                onclick={() => session.bid(false)}
            >
                {session.picks[0] === undefined ? 'Bid' : `Bid ${cardName(session.picks[0])}`}
            </button>
            {#if !state.mandatoryBids}
                <button disabled={!live} onclick={() => session.bid(true)}>Hold back</button>
            {/if}
        </div>
    {:else if session.canPayTribute}
        <p class="prompt">The Emperor demands {session.pickCount} of your cards: choose them.</p>
        <div class="buttons">
            <button
                disabled={!live || session.picks.length !== session.pickCount}
                onclick={() => session.payTribute()}>Hand them over</button
            >
        </div>
    {:else if state.machineState === MachineState.Bidding}
        <p class="prompt">Waiting for the others to bid for first place.</p>
    {:else if !session.isMyTurn}
        <p class="prompt">
            Waiting for <PlayerName playerId={state.activePlayerIds[0]} />.
        </p>
    {:else if session.canStart}
        <p class="prompt">You have no pyramids on the board: stand a small one on any card.</p>
        <div class="buttons">
            {#each drawCounts as count (count)}
                <button disabled={!live} onclick={() => session.draw(count)}>Draw {count}</button>
            {/each}
            <button disabled={!live} onclick={() => session.pass()}>Pass</button>
            {#if session.canCallEnd}
                <button disabled={!live} onclick={() => session.callEnd()}>Call the end</button>
            {/if}
        </div>
    {:else if session.pickMode === 'wild'}
        <p class="prompt">
            Pick two cards of one suit, or two trumps, to discard for a wild power.
        </p>
        <div class="buttons">
            <button
                disabled={!live || session.picks.length !== 2}
                onclick={() => session.discardForWild()}>Discard them</button
            >
            <button onclick={() => session.cancelMode()}>Cancel</button>
        </div>
    {:else if session.reorienting}
        <p class="prompt">Tap your pyramids to point them anew.</p>
        <div class="buttons">
            <button
                disabled={!live || session.newFacings.length === 0}
                onclick={() => session.sendReorient()}
                >Reorient {session.newFacings.length || ''}</button
            >
            <button onclick={() => session.cancelMode()}>Cancel</button>
        </div>
    {:else if session.isChoosingOption}
        <p class="prompt">
            Play a card from your hand, tap a card you stand on to use it, or:
            {#if state.turn && state.turn.extraTurns > 0}<em>(another turn to come)</em>{/if}
        </p>
        <div class="buttons">
            {#each drawCounts as count (count)}
                <button disabled={!live} onclick={() => session.draw(count)}>Draw {count}</button>
            {/each}
            {#if session.canReorient}
                <button disabled={!live} onclick={() => session.startReorient()}>Reorient</button>
            {/if}
            {#if session.canWild}
                <button disabled={!live} onclick={() => session.startWild()}
                    >Discard two for wild</button
                >
            {/if}
            <button disabled={!live} onclick={() => session.pass()}>Pass</button>
            {#if session.canCallEnd}
                <button disabled={!live} onclick={() => session.callEnd()}>Call the end</button>
            {/if}
        </div>
    {:else if frame}
        <p class="prompt">
            <strong>{cardName(frame.cardId)}</strong>
            {#if frame.copied !== undefined}(as {cardName(frame.copied)}){/if}
            — {powerName(frame.power)}
            {#if frame.used > 0}<em>· again, if you like</em>{/if}
        </p>
        {#if session.canTurnOver}
            <div class="buttons">
                <button disabled={!live} onclick={() => session.turnOver()}>Turn over a card</button
                >
            </div>
        {:else}
            <p class="hint">
                {#if session.choices.length === 0}
                    Nothing can use this power now.
                {:else if session.selectedMinion === undefined && session.minionChoices.length > 0}
                    Choose the pyramid to use it.
                {:else if session.listedChoices.length === 0}
                    Choose what it acts on.
                {/if}
            </p>
            <div class="buttons">
                {#each session.listedChoices as choice (choice.key)}
                    <button disabled={!live} onclick={() => session.chooseUse(choice)}
                        >{choice.label}</button
                    >
                {/each}
                {#if session.canSkip}
                    <button class="quiet" disabled={!live} onclick={() => session.skipPower()}
                        >{frame.used > 0 ? 'Done' : 'Skip'}</button
                    >
                {/if}
            </div>
        {/if}
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        color: var(--zr-ink);
        text-align: center;
    }
    .prompt {
        font-size: 15px;
    }
    .hint {
        font-size: 13px;
        color: var(--zr-ink-quiet);
    }
    .scores {
        display: flex;
        gap: 14px;
        flex-wrap: wrap;
        justify-content: center;
        font-size: 14px;
    }
    .buttons {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        justify-content: center;
    }
    button {
        border: 1px solid var(--zr-panel-edge);
        background: var(--zr-panel);
        color: var(--zr-ink);
        border-radius: 8px;
        padding: 4px 10px;
        font-size: 14px;
    }
    button:hover:not(:disabled) {
        background: var(--zr-panel-hover);
    }
    button:disabled {
        opacity: 0.45;
    }
    button.quiet {
        color: var(--zr-ink-quiet);
    }
</style>
