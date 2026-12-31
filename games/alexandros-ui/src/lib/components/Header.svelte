<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Legend from './Legend.svelte'
    import ReversalControls from './ReversalControls.svelte'
    import ValuesToggle from './ValuesToggle.svelte'

    const session = getGameSession()
    // Full screen draws a second header in its dialog; each anchors its own rules summary.
    const uid = $props.id()
    const headerId = `sx-header-${uid}`

    const currentPlayerId = $derived(session.gameState.activePlayerIds[0])
</script>

<div id={headerId} class="turn-row">
    <div class="whose">
        {#if session.isViewingHistory}
            History
        {:else if session.gameState.result}
            End of game
        {:else if session.isMyTurn}
            Your turn
        {:else}
            <PlayerName playerId={currentPlayerId} possessive={true} additionalClasses="" /> turn
        {/if}
    </div>
    <div class="controls">
        <ReversalControls />
        <ValuesToggle />
        <Legend reference={`#${headerId}`} />
    </div>
</div>

<style>
    .turn-row {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        height: 44px;
        padding: 0 14px;
        color: var(--sx-slip);
    }

    .whose {
        min-width: 0;
        overflow: hidden;
        font-family: var(--sx-inscribed);
        font-size: 21px;
        letter-spacing: 0.06em;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .controls {
        display: flex;
        flex-shrink: 0;
        align-items: center;
        gap: 6px;
    }

    @media (max-width: 639px), (max-height: 520px) {
        .turn-row {
            height: 31px;
            padding: 0 8px;
        }

        .whose {
            font-size: 16px;
        }
    }
</style>
