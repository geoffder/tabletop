<script lang="ts">
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { EndReason } from '@tabletop/minoa'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()

    const REASONS: Record<EndReason, string> = {
        [EndReason.AllAssigned]: 'Every region is claimed',
        [EndReason.NoMove]: 'no stick left to place'
    }

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }

    // The sides' scores, best first.
    const scores = $derived(
        session.gameState
            .sides()
            .map((side) => session.gameState.sideScoreOf(side[0]))
            .toSorted((a, b) => b - a)
            .join('–')
    )

    const reason = $derived.by(() => {
        if (session.gameCall) return undefined
        const endReason = session.gameState.endReason
        if (endReason === undefined) throw Error('A finished game records why it ended')
        if (endReason === EndReason.NoMove) {
            const stuck = session.gameState.stuckPlayerId
            if (stuck === undefined) throw Error('A game without a move records who had none')
            return `${nameOf(stuck)} had ${REASONS[endReason]} · ${scores}`
        }
        return `${REASONS[endReason]} · ${scores}`
    })

    const headline = $derived.by(() => {
        const winners = session.gameState.winningPlayerIds
        if (winners.length === 0) throw Error('A finished game has its winners')
        const names = winners.map(nameOf)
        const partners = session.gameState.sideOf(winners[0])
        if (winners.length > 1 && winners.every((winner) => partners.includes(winner))) {
            return `${names.join(' and ')} win`
        }
        if (winners.length > 1) return 'A draw'
        return names[0] === 'You' ? 'You win' : `${names[0]} wins`
    })
</script>

<div class="ending">
    {#if reason}
        <span class="winner">{headline}</span>
        <span class="reason" title={reason}>{reason}</span>
    {:else}
        <CalledGameEnding class="text-[18px] tracking-[0.02em]" />
    {/if}
</div>

<style>
    /* Within the height the action panel holds: the winner over the reason, the reason trimmed
       rather than wrapped. */
    .ending {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
        max-width: 100%;
        line-height: 1.2;
    }

    .winner {
        font-size: 20px;
        font-weight: 600;
        letter-spacing: 0.06em;
        white-space: nowrap;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .reason {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 15px;
        color: var(--minoa-ink-quiet);
    }

    @media (max-width: 639px) {
        .reason {
            font-size: 13px;
        }
    }
</style>
