<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import type { HistoryEntry } from '$lib/history/historyEntries.js'
    import { entrySegments } from '$lib/history/entryText.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    let { entry, brief = false }: { entry: HistoryEntry; brief?: boolean } = $props()

    const session = getGameSession()

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }

    // Mid-sentence, you are "you".
    function passedName(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'you' : session.getPlayerName(playerId)
    }
</script>

{#if entry.kind === 'call'}
    <CalledGameDescription action={entry.action} />
{:else}<span
        ><span class="name">{nameOf(entry.playerId)}</span
        >{#each entrySegments(entry, session.gameState.board.geometry, passedName, brief) as segment, index (index)}{#if segment.kind === 'text'}{segment.text}{:else if segment.kind === 'square'}<span
                    class="square">{segment.square}</span
                >{:else}<span class="square">{segment.squares[0]}</span><span
                    class="bar"
                    aria-label="fenced from"
                ></span><span class="square">{segment.squares[1]}</span>{/if}{/each}</span
    >{/if}

<style>
    .name {
        font-weight: 700;
    }

    .square {
        letter-spacing: 0.03em;
        color: var(--fendo-orange-deep);
        font-weight: 700;
    }

    /* A fence between two squares: a short black stick, as the logo's line parts its letters. */
    .bar {
        display: inline-block;
        width: 2px;
        height: 1em;
        margin: 0 3px;
        vertical-align: -0.15em;
        background: var(--fendo-stick);
    }
</style>
