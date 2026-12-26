<script lang="ts">
    import { assert, GameResult } from '@tabletop/common'
    import { SIDES } from '@tabletop/alien-city'
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()

    // The city is finished: the higher total wins, equal totals draw.
    const ending = $derived.by(() => {
        const state = session.gameState
        const totals = SIDES.map((side) => ({
            side,
            playerId: state.playerOf(side),
            total: state.board.scoreOf(side).total
        }))
        if (state.result === GameResult.Draw) {
            assert(totals[0].total === totals[1].total, 'A drawn city has equal totals')
            return { winner: undefined, totals }
        }
        const [winner] = state.winningPlayerIds
        assert(winner !== undefined, 'A won game of Alien City names its winner')
        return { winner, totals }
    })

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }
</script>

<div class="ending">
    {#if session.gameCall}
        <CalledGameEnding class="text-[18px] tracking-[0.02em]" />
    {:else}
        <span class="winner">
            {#if ending.winner === undefined}
                A draw
            {:else}
                {ending.winner === session.myPlayer?.id
                    ? 'You win'
                    : `${session.getPlayerName(ending.winner)} wins`}
            {/if}
        </span>
        <span class="reason">
            {#each ending.totals as total, index (total.side)}{#if index > 0}<span class="dash"
                        >–</span
                    >{/if}<span class="total">{nameOf(total.playerId)} {total.total}</span>{/each}
        </span>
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

    .winner {
        font-size: 20px;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--ac-table-ink);
    }

    .reason {
        font-size: 15px;
        letter-spacing: 0.03em;
        white-space: nowrap;
        color: var(--ac-table-quiet);
    }

    .total {
        font-variant-numeric: tabular-nums;
    }

    .dash {
        padding: 0 6px;
    }
</style>
