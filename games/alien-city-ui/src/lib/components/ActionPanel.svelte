<script lang="ts">
    import { lotName, StructureKind, structure, type Guild } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyEntries } from '$lib/history/historyEntries.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import { holdTallest } from './holdTallest.js'
    import GameEndPanel from './GameEndPanel.svelte'
    import PieceIcon from './PieceIcon.svelte'

    const session = getGameSession()

    // The ending takes the panel's place, so the height it holds keeps the board still.
    const ended = $derived(session.gameState.result !== undefined && !session.isViewingHistory)
    const acting = $derived(session.canBuild || session.canCap)
    const lastEntry = $derived(historyEntries(session.actions).at(-1))
    const capsLeft = $derived(
        session.myPlayer ? session.gameState.unusedCaps(session.myPlayer.id).length : 0
    )
    const stagedTower = $derived(
        session.stagedTower === undefined
            ? undefined
            : {
                  id: session.stagedTower,
                  guild: structure(session.stagedTower).guild,
                  lot: session.gameState.board.lotOf(session.stagedTower)
              }
    )
    const waitingFor = $derived(
        session.gameState.activePlayerIds[0]
            ? session.getPlayerName(session.gameState.activePlayerIds[0])
            : undefined
    )
</script>

{#snippet piece(kind: StructureKind, guild: Guild)}<PieceIcon
        {kind}
        color={guild}
        height={24}
    /><span class="guild">{guild} {kind}</span>{/snippet}

<!-- One row: the last turn while you wait, the prompt on your turn, the result at the end. -->
<div class="panel" {@attach holdTallest}>
    {#if ended}
        <GameEndPanel />
    {:else if session.isViewingHistory || !acting}
        {#if lastEntry}
            <span class="line"><HistoryEntryLine entry={lastEntry} brief /></span>
        {:else}
            <span>
                {session.isViewingHistory
                    ? 'The city is laid out'
                    : `Waiting for ${waitingFor ?? 'Black'}`}
            </span>
        {/if}
    {:else if session.canBuild}
        {#if session.chosen && session.stagedLot !== undefined}
            <span class="line"
                >Build the {@render piece(session.chosen.kind, session.chosen.guild)} on
                <b>{lotName(session.stagedLot)}</b>
                <button
                    type="button"
                    class="inline"
                    onclick={() => session.build(session.stagedLot!)}>Build</button
                ></span
            >
        {:else if session.chosen}
            <span class="line"
                >Choose a lot for your {@render piece(
                    session.chosen.kind,
                    session.chosen.guild
                )}</span
            >
        {:else}
            <span>Choose a structure to build</span>
        {/if}
    {:else if stagedTower}
        <span class="line"
            >Cap the {@render piece(StructureKind.Tower, stagedTower.guild)} on
            <b>{lotName(stagedTower.lot)}</b>
            <button type="button" class="inline" onclick={() => session.cap(stagedTower.id)}
                >Cap</button
            >
            or
            <button type="button" class="inline" onclick={() => session.skipCap()}
                >Skip capping</button
            ></span
        >
    {:else}
        <span class="line"
            >Choose a tower to cap ({capsLeft}
            {capsLeft === 1 ? 'cap' : 'caps'} left) or
            <button type="button" class="inline" onclick={() => session.skipCap()}
                >Skip capping</button
            ></span
        >
    {/if}
</div>

<style>
    .panel {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 10px;
        min-height: 46px;
        padding: 4px 16px;
        text-align: center;
        font-family: var(--ac-face);
        font-size: 18px;
        letter-spacing: 0.02em;
        color: var(--ac-ink);
    }

    .line :global(.structure-icon) {
        margin: 0 3px 0 2px;
    }

    .guild {
        margin-left: 3px;
        font-weight: 600;
    }

    b {
        font-weight: 700;
        color: #1f5fbf;
        letter-spacing: 0.04em;
    }

    .inline {
        padding: 0 8px;
        margin-left: 2px;
        border-radius: 8px;
        font-size: inherit;
        font-weight: 600;
        color: var(--ac-ink);
        background: var(--ac-panel-inset);
        box-shadow:
            inset 0 0 0 1.5px var(--ac-turn),
            0 1px 2px rgb(10 15 30 / 0.25);
    }

    @media (hover: hover) {
        .inline:hover {
            background: var(--ac-panel-hover);
        }
    }

    @media (max-width: 639px) {
        .panel {
            font-size: 16px;
            padding: 4px 8px;
            gap: 2px 6px;
        }
    }
</style>
