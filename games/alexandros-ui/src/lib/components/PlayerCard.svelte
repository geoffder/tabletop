<script lang="ts">
    import { emblemAt, GUARDS_PER_PLAYER, WINNING_SCORE } from '@tabletop/alexandros'
    import type { ScoreAnimator } from '$lib/animators/scoreAnimator.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import GuardIcon from './GuardIcon.svelte'

    // A panel off a painted jar: the governor's name on their own glaze, their points and what the
    // next levy brings, and under the band their guards and cards.
    let { playerId, scores }: { playerId: string; scores: ScoreAnimator } = $props()

    const session = getGameSession()

    const player = $derived(session.gameState.getPlayerState(playerId))
    const income = $derived(session.incomeOf(playerId))
    const guards = $derived(
        Array.from({ length: GUARDS_PER_PLAYER }, (_, id) => {
            const posted = player.guards.find((guard) => guard.id === id)
            return { id, posted: posted !== undefined, emblem: posted && emblemAt(posted.spaceId) }
        }).toSorted((a, b) => Number(b.posted) - Number(a.posted))
    )
    const over = $derived(session.gameState.result !== undefined)
    const lit = $derived(
        over
            ? session.gameState.winningPlayerIds.includes(playerId)
            : session.gameState.activePlayerIds.includes(playerId)
    )
    const inSupply = $derived(guards.filter((guard) => !guard.posted).length)
</script>

<section class="player sx-panel" class:lit>
    <header
        style:background={session.colors.getPlayerBgColorValue(playerId)}
        style:color={session.colors.getPlayerTextColorValue(playerId)}
    >
        <h3>{session.getPlayerName(playerId)}</h3>
        {#if lit}<span class="note">{over ? 'Winner' : 'To play'}</span>{/if}
    </header>
    <div class="points">
        <span class="score" {@attach scores.scoreAt(playerId)}>{player.score}</span>
        <span class="levy" title="What the next levy of taxes would bring">
            <b>+{income}</b> next levy
        </span>
        <span class="track" aria-hidden="true">
            <i
                style:width={`${Math.min(100, (player.score / WINNING_SCORE) * 100)}%`}
                style:background={session.colors.getPlayerBgColorValue(playerId)}
            ></i>
        </span>
    </div>
    <div class="holdings">
        <span
            class="guards"
            role="img"
            aria-label={`${inSupply} of ${GUARDS_PER_PLAYER} guards to post`}
        >
            {#each guards as guard (guard.id)}
                <span class="guard" class:posted={guard.posted}>
                    <GuardIcon {playerId} emblem={guard.emblem} size={32} />
                </span>
            {/each}
        </span>
        <span class="cards" role="img" aria-label={`${player.handCount} cards in hand`}>
            <span class="back"><Card /></span><b>{player.handCount}</b>
        </span>
    </div>
</section>

<style>
    .player {
        overflow: hidden;
        font-family: var(--sx-face);
    }

    .lit {
        box-shadow:
            0 0 0 2px var(--sx-turn),
            0 0 16px rgb(240 164 95 / 0.45);
    }

    header {
        display: flex;
        align-items: baseline;
        gap: 10px;
        padding: 6px 12px 5px;
        border-bottom: 3px double var(--sx-ink);
    }

    h3 {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--sx-inscribed);
        font-size: 18px;
        letter-spacing: 0.05em;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .note {
        font-size: 14px;
        font-weight: 700;
    }

    .points {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: center;
        gap: 0 12px;
        padding: 6px 12px 2px;
    }

    .score {
        grid-row: 1 / 3;
        min-width: 1.6em;
        font-size: 42px;
        font-weight: 700;
        font-variant-numeric: lining-nums tabular-nums;
        line-height: 1;
    }

    .levy {
        font-size: 16px;
    }

    .levy b {
        font-size: 19px;
        font-variant-numeric: lining-nums;
    }

    .track {
        height: 7px;
        border-radius: 4px;
        background: rgb(246 235 208 / 0.18);
        overflow: hidden;
    }

    .track i {
        display: block;
        height: 100%;
        border-radius: 4px;
    }

    .holdings {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 12px 9px;
    }

    .guards {
        display: flex;
        gap: 5px;
    }

    /* Posted on the map, so gone from here. */
    .guard.posted {
        opacity: 0.42;
    }

    .cards {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 19px;
        font-variant-numeric: lining-nums;
    }

    .back {
        width: 23px;
        height: 31px;
    }
</style>
