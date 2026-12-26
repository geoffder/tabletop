<script lang="ts">
    import { fade } from 'svelte/transition'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyEntries, type HistoryEntry } from '$lib/history/historyEntries.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'

    const session = getGameSession()
    // A hexagon a unit from its middle to each corner, a corner up, as the board's hubs.
    const HUB = 'M 0 -1 L 0.87 -0.5 L 0.87 0.5 L 0 1 L -0.87 0.5 L -0.87 -0.5 Z'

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

<div class="history minoa-basin h-full min-h-[300px] w-full overflow-auto rounded-lg p-2">
    {#if session.gameState.result && !session.isViewingHistory}
        <div class="divider">Game over</div>
    {/if}
    {#each entries as entry (entry.id)}
        {#if entry.kind === 'call'}
            <div class="entry call" in:fade={{ duration: 200 }}>
                <span class="text-left text-[15px] leading-snug">
                    <HistoryEntryLine {entry} />
                </span>
            </div>
        {:else}
            <button
                type="button"
                class="entry"
                class:replaying={replaying?.entryId === entry.id}
                title="Replay on the board"
                onclick={() => replay(entry)}
                in:fade={{ duration: 200 }}
            >
                <!-- The mover, a hub of the board's in their colour. -->
                <svg class="mover" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">
                    <path d={HUB} style:fill={session.colors.getPlayerBgColorValue(entry.playerId)}
                    ></path>
                </svg>
                <span class="text-left text-[15px] leading-snug">
                    <HistoryEntryLine {entry} />
                </span>
            </button>
        {/if}
    {:else}
        <div class="p-3 text-center italic text-(--minoa-card-quiet)">No moves yet</div>
    {/each}
</div>

<style>
    /* White like the player cards, so black pieces show as well as the rest. */
    .history {
        background: var(--minoa-card);
        color: var(--minoa-card-ink);
        box-shadow: 0 2px 6px rgb(60 45 25 / 0.25);
    }

    .entry {
        display: flex;
        width: 100%;
        gap: 10px;
        padding: 6px 8px;
        border-radius: 6px;
    }

    .mover {
        flex-shrink: 0;
        width: 14px;
        height: 14px;
        margin-top: 4px;
    }

    .mover path {
        stroke: var(--minoa-basalt, #45454b);
        stroke-width: 0.22;
        stroke-linejoin: round;
    }

    .entry.call {
        font-style: italic;
    }

    button.entry:hover {
        background: rgb(60 45 25 / 0.09);
    }

    .entry.replaying {
        background: rgb(242 193 78 / 0.18);
    }

    .divider {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 6px 4px 10px;
        font-size: 11px;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--minoa-card-quiet);
    }

    .divider::before,
    .divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--minoa-card-rule);
    }
</style>
