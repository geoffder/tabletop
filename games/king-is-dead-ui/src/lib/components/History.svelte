<script lang="ts">
    import { fade } from 'svelte/transition'
    import { isResolveStruggle } from '@tabletop/king-is-dead'
    import { TINCTURES } from '$lib/board/heraldry.js'
    import { type HistoryEntry, historyEntries } from '$lib/history/historyEntries.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import RegionBanner from './RegionBanner.svelte'

    const session = getGameSession()

    let replaying = $state.raw<{ entryId: string; entries: HistoryEntry[] } | undefined>(undefined)
    // History may begin partway through, once the first regions are decided.
    const decidedBefore = $derived(
        session.gameState.struggles.length - session.actions.filter(isResolveStruggle).length
    )
    const liveEntries = $derived(historyEntries(session.actions, decidedBefore))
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

<div class="history">
    {#each entries as entry (entry.id)}
        {#if entry.kind === 'turn'}
            <button
                type="button"
                class="entry replayable"
                class:replaying={replaying?.entryId === entry.id}
                style:--own={session.colors.getPlayerBgColorValue(entry.playerId)}
                title="Replay on the map"
                onclick={() => replay(entry)}
                in:fade={{ duration: 200 }}
            >
                <span class="card"
                    >{#if entry.play}<CardFace card={entry.play.card} />{/if}</span
                >
                <HistoryEntryLine {entry} />
            </button>
        {:else if entry.kind === 'struggle'}
            <button
                type="button"
                class="entry struggle"
                class:replaying={replaying?.entryId === entry.id}
                style:background={TINCTURES[entry.outcome].field}
                style:color={TINCTURES[entry.outcome].charge}
                title="Replay on the map"
                onclick={() => replay(entry)}
                in:fade={{ duration: 200 }}
            >
                <RegionBanner outcome={entry.outcome} />
                <HistoryEntryLine {entry} />
            </button>
        {:else}
            <div class="entry quiet" in:fade={{ duration: 200 }}><HistoryEntryLine {entry} /></div>
        {/if}
    {:else}
        <div class="none-yet">Nobody has made a move yet</div>
    {/each}
</div>

<style>
    .history {
        height: 100%;
        min-height: 300px;
        overflow: auto;
        border-radius: 4px;
        background: var(--kd-paper);
        box-shadow: 0 0 0 1px var(--kd-rule);
        color: var(--kd-ink);
        font-size: 16px;
        line-height: 1.34;
    }

    .entry {
        display: flex;
        align-items: center;
        width: 100%;
        gap: 10px;
        padding: 7px 10px 7px 8px;
        border-left: 5px solid var(--own, transparent);
        border-bottom: 1px solid rgb(43 28 16 / 0.2);
        text-align: left;
    }

    .card {
        flex-shrink: 0;
        width: 34px;
        height: 45px;
    }

    .struggle {
        padding-block: 6px;
        border-left: 0;
    }

    .quiet {
        padding-block: 4px;
        color: var(--kd-ink-quiet);
        font-size: 15px;
    }

    .replaying {
        box-shadow: inset 0 0 0 3px var(--kd-gold);
    }

    @media (hover: hover) {
        .replayable:hover {
            background: rgb(43 28 16 / 0.08);
        }
    }

    .none-yet {
        padding: 14px;
        text-align: center;
        opacity: 0.8;
    }
</style>
