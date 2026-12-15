<script lang="ts">
    import type { Facing } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { tableFacing } from '$lib/board/geometry.js'
    import { describeAction } from '$lib/history/describe.js'
    import { factionLabel, pieceLabel } from '$lib/model/names.js'

    const session = getGameSession()
    const names = $derived({
        factionName: (factionId: number) => factionLabel(session, factionId),
        pieceName: (pieceId: number) => pieceLabel(session, pieceId),
        tableFacing: (facing: Facing) => tableFacing(session.layout, facing)
    })
    const lines = $derived(
        session.actions
            .map((action) => ({ action, text: describeAction(action, names) }))
            .filter((line) => line.text !== undefined)
            .toReversed()
    )
</script>

<div class="history">
    {#each lines as line (line.action.id)}
        <button
            type="button"
            class="line"
            onclick={() => {
                if (line.action.index !== undefined)
                    session.history.goToActionIndex(line.action.index)
            }}>{line.text}</button
        >
    {:else}
        <div class="line quiet">Nothing has happened yet</div>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 6px;
        border-radius: 10px;
        background: var(--gn-panel);
        box-shadow: var(--gn-panel-shadow);
        border: 1px solid var(--gn-panel-edge);
        color: var(--gn-ink);
        max-height: 70dvh;
        overflow-y: auto;
    }

    .line {
        padding: 4px 8px;
        border-radius: 6px;
        text-align: left;
        font-size: 14px;
        color: inherit;
        background: transparent;
    }

    .quiet {
        color: var(--gn-ink-quiet);
    }

    @media (hover: hover) {
        .line:hover {
            background: var(--gn-panel-hover);
        }
    }
</style>
