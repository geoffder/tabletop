<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import type { HistoryEntry } from '$lib/history/historyEntries.js'
    import { entrySegments } from '$lib/history/entryText.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import StickIcon from './StickIcon.svelte'

    let { entry, brief = false }: { entry: HistoryEntry; brief?: boolean } = $props()

    const session = getGameSession()

    const played = $derived(entry.kind === 'call' ? undefined : entry)
    const name = $derived.by(() => {
        if (played === undefined) return ''
        return played.playerId === session.myPlayer?.id
            ? 'You'
            : session.getPlayerName(played.playerId)
    })
    const segments = $derived(played ? entrySegments(played, brief) : [])
</script>

{#if entry.kind === 'call'}
    <span><CalledGameDescription action={entry.action} /></span>
{:else}
    <span
        ><span class="font-semibold">{name}</span
        >{#each segments as segment, index (index)}{#if segment.kind === 'text'}{segment.text}{:else if segment.kind === 'stick'}<span
                    class="icon"><StickIcon color={segment.color} size={10} /></span
                >{:else if segment.kind === 'playerStick'}<span class="icon"
                    ><StickIcon
                        color={session.gameState.sticksOf(segment.playerId)}
                        size={10}
                    /></span
                >{:else if segment.kind === 'player'}<span class="font-semibold"
                    >{session.getPlayerName(segment.playerId)}</span
                >{:else}<span class="line">{session.notation.line(segment.line)}</span
                >{/if}{/each}</span
    >
{/if}

<style>
    .icon {
        display: inline-flex;
        vertical-align: middle;
        margin: 0 1px;
    }

    .line {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
    }
</style>
