<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyEntries } from '$lib/history/historyEntries.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import { holdTallest } from './holdTallest.js'
    import GameEndPanel from './GameEndPanel.svelte'

    const session = getGameSession()

    // The ending takes the panel's place, so the height it holds keeps the board still.
    const ended = $derived(session.gameState.result !== undefined && !session.isViewingHistory)
    const acting = $derived(session.canMove || session.canBuild || session.canPlace)
    const name = (square: number) => session.gameState.board.geometry.squareName(square)

    const lastEntry = $derived(historyEntries(session.actions).at(-1))
    // Your opponent passed after your last turn, so you move again.
    const passed = $derived(
        lastEntry !== undefined &&
            lastEntry.kind !== 'call' &&
            lastEntry.passedPlayerId !== undefined &&
            lastEntry.passedPlayerId !== session.myPlayer?.id
            ? lastEntry.passedPlayerId
            : undefined
    )
</script>

<!-- One row: the last move while you wait, the prompt on your turn, the winner at the end. -->
<div class="panel" {@attach holdTallest}>
    {#if ended}
        <GameEndPanel />
    {:else if session.isViewingHistory || !acting}
        {#if lastEntry}
            <HistoryEntryLine entry={lastEntry} brief />
        {:else}
            <span>{session.isViewingHistory ? 'The game begins' : 'Waiting for White'}</span>
        {/if}
    {:else}
        {#if passed !== undefined && !session.builder && !session.chosen && !session.placing}
            <span class="passed">{session.getPlayerName(passed)} passes</span>
        {/if}
        {@render prompt()}
    {/if}
</div>

{#snippet prompt()}
    {#if session.builder}
        <span>Build a fence beside <b>{name(session.builder.square)}</b></span>
    {:else if session.chosen}
        <span>Move the pawn on <b>{name(session.chosen.square)}</b>, or fence beside it</span>
    {:else if session.placing && session.choosable.length > 0}
        <span
            >Place a pawn on a marked square, or <button
                type="button"
                class="inline"
                onclick={() => session.togglePlacing()}>Move</button
            ></span
        >
    {:else if session.placing}
        <span>Place a pawn on a marked square</span>
    {:else if session.choosable.length > 0 && session.reservePawn !== undefined}
        <span
            >Choose a pawn to move, or <button
                type="button"
                class="inline"
                onclick={() => session.togglePlacing()}>Place</button
            > a new one</span
        >
    {:else if session.choosable.length > 0}
        <span>Choose a pawn to move or fence beside</span>
    {:else}
        <span
            >No pawn can fence: <button
                type="button"
                class="inline"
                onclick={() => session.togglePlacing()}>Place</button
            > a new one</span
        >
    {/if}
{/snippet}

<style>
    .panel {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 10px;
        min-height: 48px;
        padding: 4px 16px;
        text-align: center;
        font-family: var(--fendo-display);
        font-size: 17px;
        font-weight: 500;
        letter-spacing: 0.03em;
        color: var(--fendo-ink);
    }

    /* A square named in the prompt, in the orange pawns' lacquer. */
    b {
        font-weight: 700;
        color: var(--fendo-orange-deep);
    }

    .inline {
        padding: 0 8px;
        margin-left: 2px;
        border-radius: 2px;
        font-size: inherit;
        font-weight: 700;
        color: var(--fendo-ink);
        background: var(--fendo-panel-inset);
        box-shadow: inset 0 0 0 1.5px var(--fendo-stick);
    }

    @media (hover: hover) {
        .inline:hover {
            background: var(--fendo-panel-hover);
        }
    }

    /* A pass, set apart before the prompt it gives way to. */
    .passed {
        padding: 0 8px;
        border-radius: 2px;
        font-size: 14px;
        font-weight: 700;
        color: var(--fendo-panel);
        background: var(--fendo-stick);
        white-space: nowrap;
    }

    @media (max-width: 639px) {
        .panel {
            font-size: 15px;
            padding: 4px 8px;
        }
    }
</style>
