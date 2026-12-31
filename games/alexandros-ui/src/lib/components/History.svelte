<script lang="ts">
    import { fade } from 'svelte/transition'
    import { type HistoryEntry, historyEntries } from '$lib/history/historyEntries.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import GuardIcon from './GuardIcon.svelte'
    import HistoryEntryLine from './HistoryEntryLine.svelte'

    const session = getGameSession()

    let replaying = $state.raw<{ entryId: string; entries: HistoryEntry[] } | undefined>(undefined)
    const liveEntries = $derived(historyEntries(session.actions))
    const entries = $derived((replaying?.entries ?? liveEntries).toReversed())

    async function replay(entry: HistoryEntry) {
        if (replaying) return
        replaying = { entryId: entry.id, entries: liveEntries }
        try {
            await session.history.replayRange(entry.firstIndex, entry.lastIndex)
        } finally {
            replaying = undefined
        }
    }
</script>

<div class="history sx-panel">
    {#each entries as entry (entry.id)}
        {#if entry.kind === 'turn'}
            <button
                type="button"
                class="entry replayable"
                class:replaying={replaying?.entryId === entry.id}
                title="Replay on the map"
                onclick={() => replay(entry)}
                in:fade={{ duration: 200 }}
            >
                <GuardIcon playerId={entry.playerId} size={22} />
                <HistoryEntryLine {entry} />
            </button>
        {:else}
            <div class="entry" in:fade={{ duration: 200 }}><HistoryEntryLine {entry} /></div>
        {/if}
    {:else}
        <div class="none-yet">No marches yet</div>
    {/each}
</div>

<style>
    .history {
        height: 100%;
        min-height: 300px;
        overflow: auto;
        padding: 6px;
        font-size: 16px;
        line-height: 1.4;
    }

    .entry {
        display: flex;
        width: 100%;
        gap: 9px;
        padding: 7px 8px;
        text-align: left;
        border-bottom: 1px solid var(--sx-rule);
    }

    .entry:last-child {
        border-bottom: 0;
    }

    .replaying {
        background: rgb(208 122 66 / 0.35);
    }

    @media (hover: hover) {
        .replayable:hover {
            background: rgb(208 122 66 / 0.16);
        }
    }

    .none-yet {
        padding: 14px;
        text-align: center;
        opacity: 0.8;
    }
</style>
