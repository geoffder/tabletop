<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import type { CapEntry, HistoryEntry, TurnEntry } from '$lib/history/historyEntries.js'
    import { entrySegments, type Segment } from '$lib/history/entryText.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PieceIcon from './PieceIcon.svelte'

    // `named` false leaves off whose move it was, as a list of one player's own moves does. `rim`
    // draws each piece with its light edge, for a line on the dark.
    let {
        entry,
        brief = false,
        named = true,
        rim = false
    }: { entry: HistoryEntry; brief?: boolean; named?: boolean; rim?: boolean } = $props()

    const session = getGameSession()

    // Without the name, the line begins at its verb: "Built a red tower on D2".
    function segmentsOf(entry: TurnEntry | CapEntry): Segment[] {
        const segments = entrySegments(entry, brief)
        const [first, ...rest] = segments
        if (named || first?.kind !== 'text') return segments
        const words = first.text.trimStart()
        return [{ kind: 'text', text: words.charAt(0).toUpperCase() + words.slice(1) }, ...rest]
    }

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }
</script>

{#if entry.kind === 'call'}
    <CalledGameDescription action={entry.action} />
{:else}<span
        >{#if named}<span class="name">{nameOf(entry.playerId)}</span
            >{/if}{#each segmentsOf(entry) as segment, index (index)}{#if segment.kind === 'text'}{segment.text}{:else if segment.kind === 'lot'}<span
                    class="lot">{segment.lot}</span
                >{:else if segment.kind === 'player'}<span class="name"
                    >{nameOf(segment.playerId)}</span
                >{:else}<PieceIcon
                    kind={segment.structure}
                    color={segment.guild}
                    height={brief ? 21 : 18}
                    {rim}
                />{/if}{/each}</span
    >{/if}

<style>
    .name {
        font-weight: 600;
    }

    /* A lot in the ink of the panel it is on: --ac-line-lot on the dark. */
    .lot {
        font-weight: 600;
        letter-spacing: 0.04em;
        color: var(--ac-line-lot, #1f5fbf);
    }

    span :global(.piece-icon) {
        margin: 0 0.2em 0 0.1em;
    }
</style>
