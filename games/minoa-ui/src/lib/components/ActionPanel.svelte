<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import { holdTallest } from './holdTallest.js'
    import GameEndPanel from './GameEndPanel.svelte'
    import { friezePath } from './frieze.js'

    const session = getGameSession()

    // The ending takes the panel's place, so the height it holds keeps the board still.
    const ended = $derived(session.gameState.result !== undefined && !session.isViewingHistory)

    const prompt = $derived.by(() => {
        if (!session.canPlace) return undefined
        const playerId = session.myPlayer?.id
        const own = playerId !== undefined && session.gameState.supplyOf(playerId) > 0
        return own ? 'Place a stick' : 'Place a black stick'
    })

    // A frieze of running spirals along the panel's top, inside its rim.
    const FRIEZE = 14
    let width = $state(0)
</script>

{#snippet content()}
    {#if ended}
        <GameEndPanel />
    {:else if session.isViewingHistory || !prompt}
        {#if session.lastEntry}
            <HistoryEntryLine entry={session.lastEntry} brief />
        {:else}
            <span>{session.isViewingHistory ? 'The game begins' : 'Waiting for turn'}</span>
        {/if}
    {:else}
        <span>{prompt}</span>
    {/if}
{/snippet}

<!-- One row: the last move while you wait, the prompt on your turn. -->
<div class="panel" {@attach holdTallest} bind:clientWidth={width}>
    {#if width > 0}
        <svg class="frieze" width={width - 16} height={FRIEZE} aria-hidden="true">
            <path d={friezePath(width - 16, FRIEZE)}></path>
        </svg>
    {/if}
    <div class="body">{@render content()}</div>
</div>

<style>
    .panel {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        min-height: 50px;
        padding: 6px 16px 10px;
        border: 2px solid var(--minoa-terracotta);
        border-radius: 10px;
        background: var(--minoa-panel);
        box-shadow: var(--minoa-panel-shadow);
        text-align: center;
        font-size: 18px;
        letter-spacing: 0.02em;
        color: var(--minoa-ink);
    }

    .frieze {
        flex-shrink: 0;
        margin-bottom: 4px;
    }

    .frieze path {
        fill: none;
        stroke: var(--minoa-terracotta);
        stroke-width: 1.6;
        stroke-linecap: round;
    }

    .body {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 8px;
        width: 100%;
    }

    @media (max-width: 639px) {
        .panel {
            font-size: 16px;
            padding: 4px 10px 8px;
        }
    }
</style>
