<script lang="ts">
    import { fade } from 'svelte/transition'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyEntries, type HistoryEntry } from '$lib/history/historyEntries.js'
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

{#snippet line(entry: HistoryEntry)}
    <span
        class="mt-[5px] size-[12px] shrink-0 rounded-full side-dot"
        class:white={entry.kind !== 'call' && session.sideOf(entry.playerId) === 'white'}
        class:none={entry.kind === 'call'}
    ></span>
    <span class="line text-left text-[16px] leading-snug">
        <HistoryEntryLine {entry} rim />
    </span>
{/snippet}

<div class="history ac-glass h-full min-h-[300px] w-full overflow-auto rounded-[12px] p-2">
    {#if session.gameState.result && !session.isViewingHistory}
        <div class="divider">Game over</div>
    {/if}
    {#each entries as entry (entry.id)}
        <!-- Builds and caps show on the board; a called game is listed, not replayed. -->
        {#if entry.kind !== 'call'}
            <button
                type="button"
                class="entry replayable"
                class:replaying={replaying?.entryId === entry.id}
                title="Replay on the board"
                onclick={() => replay(entry)}
                in:fade={{ duration: 200 }}
            >
                {@render line(entry)}
            </button>
        {:else}
            <div class="entry" in:fade={{ duration: 200 }}>
                {@render line(entry)}
            </div>
        {/if}
    {:else}
        <div class="none-yet p-3 text-center text-(--ac-glass-quiet)">No moves yet</div>
    {/each}
</div>

<style>
    /* On smoked glass, as the scoresheets are; the lots in the light blue of the dark. */
    .history {
        --ac-line-lot: var(--ac-table-lot);
    }

    /* The side that played: a bead of its caps' colour. */
    .side-dot {
        background: radial-gradient(circle at 35% 30%, #55555c, #0c0c0e 70%);
        box-shadow: 0 0 0 1px #b3bdd3;
    }

    .side-dot.white {
        background: radial-gradient(circle at 35% 30%, #ffffff, #d4d7de 75%);
    }

    .side-dot.none {
        visibility: hidden;
    }

    .entry {
        display: flex;
        width: 100%;
        gap: 10px;
        padding: 6px 8px;
        border-radius: 6px;
    }

    .entry.replayable:hover {
        background: var(--ac-glass-hover);
    }

    .entry.replaying {
        background: rgb(242 193 78 / 0.22);
    }

    .line,
    .none-yet {
        font-family: var(--ac-face);
        letter-spacing: 0.03em;
    }

    .divider {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 6px 4px 10px;
        font-family: var(--ac-face);
        font-size: 13px;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--ac-glass-quiet);
    }

    .divider::before,
    .divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--ac-glass-rule);
    }
</style>
