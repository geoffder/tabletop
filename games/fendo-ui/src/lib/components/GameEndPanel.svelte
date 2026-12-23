<script lang="ts">
    import { assertExists, Color } from '@tabletop/common'
    import { EndReason } from '@tabletop/fendo'
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PawnIcon from './PawnIcon.svelte'

    const session = getGameSession()

    const winner = $derived.by(() => {
        const [first] = session.gameState.winningPlayerIds
        assertExists(first, 'An ended game of Fendo names its winner')
        return first
    })

    const REASONS: Record<EndReason, string> = {
        [EndReason.Enclosed]: 'Every area closed',
        [EndReason.Majority]: 'A majority of the board'
    }

    const reason = $derived.by(() => {
        if (session.gameCall) return undefined
        const territory = session.gameState.territory()
        return `${REASONS[session.gameState.endReason()]}, ${territory[Color.White]} to ${territory[Color.Orange]}`
    })
</script>

<div class="ending">
    {#if session.gameCall}
        <CalledGameEnding class="text-[17px] tracking-[0.02em]" />
    {:else}
        <!-- The winner's pawn; the reason drops to a line of its own when the two don't fit side
             by side. -->
        <span class="won">
            <span class="pawn" aria-hidden="true"><PawnIcon color={session.colorOf(winner)} /></span
            >
            <span class="winner">
                {winner === session.myPlayer?.id
                    ? 'You win'
                    : `${session.getPlayerName(winner)} wins`}
            </span>
        </span>
        <span class="reason">{reason}</span>
    {/if}
</div>

<style>
    .ending {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        column-gap: 12px;
        row-gap: 0;
        min-width: 0;
        max-width: 100%;
    }

    .won {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        max-width: 100%;
    }

    .pawn {
        flex-shrink: 0;
        width: 22px;
        height: 34px;
    }

    .winner {
        font-size: 19px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--fendo-ink);
    }

    .reason {
        font-family: var(--fendo-text);
        font-size: 16px;
        padding-top: 2px;
        white-space: nowrap;
        color: var(--fendo-ink-quiet);
    }
</style>
