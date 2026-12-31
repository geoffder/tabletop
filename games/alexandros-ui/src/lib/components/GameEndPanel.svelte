<script lang="ts">
    import { assert } from '@tabletop/common'
    import { EndReason } from '@tabletop/alexandros'
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import GuardIcon from './GuardIcon.svelte'

    const session = getGameSession()

    const REASONS: Readonly<Record<EndReason, string>> = {
        [EndReason.RedWalls]: 'The dark walls ran out',
        [EndReason.Score]: 'A hundred points were reached',
        [EndReason.NoMarch]: 'Alexander had nowhere left to go'
    }

    const ending = $derived.by(() => {
        const { players, winningPlayerIds } = session.gameState
        assert(winningPlayerIds.length > 0, 'A finished game names its winners')
        const names = winningPlayerIds.map((id) =>
            id === session.myPlayer?.id ? 'You' : session.getPlayerName(id)
        )
        const [only] = names
        return {
            title:
                names.length > 1
                    ? `${names.join(' and ')} share the win`
                    : `${only} ${only === 'You' ? 'win' : 'wins'}`,
            ranked: players.toSorted((a, b) => b.score - a.score)
        }
    })
</script>

{#if session.gameCall}
    <CalledGameEnding class="text-[19px]" />
{:else}
    <div class="ending">
        <strong>{ending.title}</strong>
        <span class="scores">
            {#each ending.ranked as { playerId, score } (playerId)}
                <span><GuardIcon {playerId} size={22} /> <b>{score}</b></span>
            {/each}
        </span>
        <small>{REASONS[session.gameState.endReason()]}</small>
    </div>
{/if}

<style>
    .ending {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 2px 16px;
    }

    strong {
        font-family: var(--sx-inscribed);
        font-size: 1.15em;
        font-weight: 400;
        letter-spacing: 0.04em;
    }

    .scores {
        display: inline-flex;
        gap: 12px;
        font-variant-numeric: lining-nums;
    }

    small {
        flex-basis: 100%;
        font-size: 15px;
    }
</style>
