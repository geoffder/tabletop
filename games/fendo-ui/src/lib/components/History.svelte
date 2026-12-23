<script lang="ts">
    import { fade } from 'svelte/transition'
    import { Color } from '@tabletop/common'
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
        class:white={entry.kind !== 'call' && entry.color === Color.White}
        class:none={entry.kind === 'call'}
    ></span>
    <span class="line text-left text-[16px] leading-snug">
        <HistoryEntryLine {entry} />
    </span>
{/snippet}

<div class="history fendo-panel h-full min-h-[300px] w-full overflow-auto rounded-[2px] p-2">
    {#if session.gameState.result && !session.isViewingHistory}
        <div class="divider">Game over</div>
    {/if}
    {#each entries as entry (entry.id)}
        <!-- Only turns show on the board; a called game is listed, not replayed. -->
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
        <div class="none-yet p-3 text-center text-(--fendo-ink-quiet)">No moves yet</div>
    {/each}
</div>

<style>
    /* The side that moved: a bead of its pawns' lacquer, edged black. */
    .side-dot {
        background: radial-gradient(circle at 35% 30%, #ffa064, var(--fendo-orange) 70%);
        box-shadow: 0 0 0 1px var(--fendo-stick);
    }

    .side-dot.white {
        background: radial-gradient(circle at 35% 30%, #ffffff, #e2dccd 75%);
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

    @media (hover: hover) {
        .entry.replayable:hover {
            background: var(--fendo-panel-hover);
        }
    }

    .entry.replaying {
        background: rgb(242 193 78 / 0.22);
    }

    .line,
    .none-yet {
        font-family: var(--fendo-text);
        font-size: 17px;
    }

    .divider {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 6px 4px 10px;
        font-family: var(--fendo-display);
        font-size: 13px;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--fendo-ink-quiet);
    }

    .divider::before,
    .divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--fendo-panel-rule);
    }
</style>
