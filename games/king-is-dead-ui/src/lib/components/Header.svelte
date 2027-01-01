<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Legend from './Legend.svelte'
    import PiecesSwitch from '$lib/trial/PiecesSwitch.svelte'
    import ReversalControls from './ReversalControls.svelte'

    const session = getGameSession()
    // Full screen draws a second header in its dialog; each anchors its own rules summary.
    const uid = $props.id()
    const headerId = `kd-header-${uid}`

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
    <PiecesSwitch />
    <div class="controls">
        <ReversalControls />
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
    }

    .whose {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--kd-gothic);
        font-size: 25px;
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
            font-size: 19px;
        }
    }
</style>
