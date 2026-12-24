<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import type { HistoryEntry } from '$lib/history/historyEntries.js'
    import { entrySegments } from '$lib/history/entryText.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import StructureIcon from './StructureIcon.svelte'

    let { entry, brief = false }: { entry: HistoryEntry; brief?: boolean } = $props()

    const session = getGameSession()

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }
</script>

{#if entry.kind === 'call'}
    <CalledGameDescription action={entry.action} />
{:else}<span
        ><span class="name">{nameOf(entry.playerId)}</span
        >{#each entrySegments(entry, brief) as segment, index (index)}{#if segment.kind === 'text'}{segment.text}{:else if segment.kind === 'lot'}<span
                    class="lot">{segment.lot}</span
                >{:else if segment.kind === 'player'}<span class="name"
                    >{nameOf(segment.playerId)}</span
                >{:else}<StructureIcon
                    kind={segment.structure}
                    color={segment.guild}
                    size={brief ? 15 : 14}
                />{/if}{/each}</span
    >{/if}

<style>
    .name {
        font-weight: 600;
    }

    .lot {
        font-weight: 600;
        letter-spacing: 0.04em;
        color: #1f5fbf;
    }
</style>
