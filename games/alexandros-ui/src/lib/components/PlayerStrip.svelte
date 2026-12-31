<script lang="ts">
    import type { ScoreAnimator } from '$lib/animators/scoreAnimator.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import Coin from './Coin.svelte'
    import GuardIcon from './GuardIcon.svelte'

    // On a phone, a small card for each player above the turn row; a press shows the full ones.
    let { onopen, scores }: { onopen: () => void; scores: ScoreAnimator } = $props()

    const session = getGameSession()
</script>

<div class="strip">
    {#each session.gameState.turnManager.turnOrder as playerId (playerId)}
        {@const player = session.gameState.getPlayerState(playerId)}
        {@const income = session.incomeOf(playerId)}
        {@const left = player.guardsInSupply().length}
        {@const lit = session.gameState.result
            ? session.gameState.winningPlayerIds.includes(playerId)
            : session.gameState.activePlayerIds.includes(playerId)}
        <button
            type="button"
            class="chip sx-panel"
            class:lit
            style:--own={session.colors.getPlayerBgColorValue(playerId)}
            style:--own-ink={session.colors.getPlayerTextColorValue(playerId)}
            aria-label={`${session.getPlayerName(playerId)}: ${player.score} points, ${income} at the next levy, ${left} guards to post, ${player.handCount} cards. Show the players`}
            onclick={onopen}
        >
            <span class="name" aria-hidden="true">{session.getPlayerName(playerId)}</span>
            <span class="facts" aria-hidden="true">
                <b class="score" {@attach scores.scoreAt(playerId)}>{player.score}</b>
                <Coin value={income} size={20} />
                <span class="held"><GuardIcon {playerId} size={13} />{left}</span>
                <span class="held cards"><i><Card /></i>{player.handCount}</span>
            </span>
        </button>
    {/each}
</div>

<style>
    .strip {
        display: flex;
        gap: 5px;
        padding: 5px 0 0 8px;
    }

    .chip {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        height: 41px;
        overflow: hidden;
        container-type: inline-size;
        font-family: var(--sx-face);
        text-align: left;
    }

    .lit {
        box-shadow: 0 0 0 2px var(--sx-turn);
    }

    .name {
        overflow: hidden;
        padding: 0 6px;
        background: var(--own);
        color: var(--own-ink);
        font-size: 13px;
        font-weight: 700;
        line-height: 18px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .facts {
        display: flex;
        align-items: center;
        gap: 6px;
        height: 23px;
        padding: 0 6px;
        font-size: 13px;
        font-variant-numeric: lining-nums;
    }

    .score {
        font-size: 18px;
        line-height: 1;
    }

    .held {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin-left: auto;
    }

    .held + .held {
        margin-left: 0;
    }

    .cards i {
        width: 10px;
        height: 13px;
    }

    /* Four players share the width: the points, the levy and the cards. */
    @container (max-width: 108px) {
        .held:not(.cards) {
            display: none;
        }

        .held + .cards {
            margin-left: auto;
        }

        .facts {
            gap: 4px;
            padding: 0 4px;
        }
    }

    @container (max-width: 76px) {
        .cards {
            display: none;
        }
    }
</style>
