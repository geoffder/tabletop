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
        rim
    /><span class="guild">{guild} {kind}</span>{/snippet}

<!-- One row on the table: the last turn while you wait, the prompt on your turn, the result at the
     end. A choice the prompt names is a button in its sentence: Build or Cap where it begins,
     Skip where it ends. -->
<div class="panel" {@attach holdTallest}>
    {#if ended}
        <GameEndPanel />
    {:else if session.isViewingHistory || !acting}
        {#if lastEntry}
            <span class="line"><HistoryEntryLine entry={lastEntry} brief rim /></span>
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
                ><button type="button" class="act" onclick={() => session.build(session.stagedLot!)}
                    >Build</button
                >
                the {@render piece(session.chosen.kind, session.chosen.guild)} on
                <b>{lotName(session.stagedLot)}</b></span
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
            ><button type="button" class="act" onclick={() => session.cap(stagedTower.id)}
                >Cap</button
            >
            the {@render piece(StructureKind.Tower, stagedTower.guild)} on
            <b>{lotName(stagedTower.lot)}</b>
            or
            <button
                type="button"
                class="act quiet"
                aria-label="Skip capping"
                onclick={() => session.skipCap()}>Skip</button
            ></span
        >
    {:else}
        <span class="line"
            >Choose a tower to cap ({capsLeft} left)
            <button
                type="button"
                class="act quiet"
                aria-label="Skip capping"
                onclick={() => session.skipCap()}>Skip</button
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
        gap: 4px 10px;
        min-height: 46px;
        padding: 2px 6px;
        font-family: var(--ac-face);
        font-size: 22px;
        font-weight: 600;
        letter-spacing: 0.02em;
        color: var(--ac-table-ink);
        --ac-line-lot: var(--ac-table-lot);
    }

    .line {
        line-height: 1.5;
    }

    .line :global(.piece-icon) {
        margin: 0 3px 0 2px;
    }

    .guild {
        margin-left: 3px;
    }

    b {
        font-weight: 700;
        color: var(--ac-table-lot);
        letter-spacing: 0.04em;
    }

    /* A choice the prompt offers, large enough to tap: to act, outlined in the cyan the board rings
       its choices with; to pass, a word in the prompt's own ink, underlined. */
    .act {
        padding: 6px 18px 7px;
        border-radius: 9px;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: 0.03em;
        line-height: 1.2;
        color: #c9fbff;
        background: rgb(8 16 26 / 0.7);
        box-shadow:
            inset 0 0 0 2px var(--ac-mark),
            0 0 12px rgb(94 240 255 / 0.35);
    }

    .act.quiet {
        padding: 6px 4px 7px;
        font-size: 1em;
        color: var(--ac-table-ink);
        background: none;
        box-shadow: none;
        text-decoration: underline;
        text-decoration-thickness: 2px;
        text-decoration-color: rgb(238 242 248 / 0.6);
        text-underline-offset: 5px;
    }

    @media (hover: hover) {
        .act:hover {
            background: rgb(94 240 255 / 0.16);
        }

        .act.quiet:hover {
            background: none;
            text-decoration-color: var(--ac-mark);
        }
    }

    .act:active {
        transform: translateY(1px);
    }

    @media (max-width: 639px) {
        .panel {
            justify-content: center;
            text-align: center;
            font-size: 18px;
            gap: 2px 6px;
        }

        .act {
            padding: 5px 14px 6px;
            font-size: 16px;
        }

        .act.quiet {
            padding: 5px 4px 6px;
            font-size: 1em;
        }
    }
</style>
