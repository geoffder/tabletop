<script lang="ts">
    import { FACTIONS } from '@tabletop/king-is-dead'
    import type { CourtFlights } from '$lib/animators/courtFlights.svelte.js'
    import { FACTION_ADJECTIVES, plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import FollowerIcon from './FollowerIcon.svelte'

    // On a phone, a small card for each player above the turn row; a press shows the full ones.
    let { onopen, courts }: { onopen: () => void; courts: CourtFlights } = $props()

    const session = getGameSession()
</script>

<div class="strip">
    {#each session.gameState.turnManager.turnOrder as playerId (playerId)}
        {@const player = session.gameState.getPlayerState(playerId)}
        {@const court = player.courtCounts()}
        {@const partner = session.gameState.teamOf(playerId)[1]}
        {@const passed =
            !session.gameState.result && session.gameState.passedPlayerIds.includes(playerId)}
        {@const lit = session.gameState.result
            ? session.gameState.winningPlayerIds.includes(playerId)
            : session.gameState.activePlayerIds.includes(playerId)}
        <button
            type="button"
            class="chip"
            class:lit
            style:--own={session.colors.getPlayerBgColorValue(playerId)}
            style:--own-ink={session.colors.getPlayerTextColorValue(playerId)}
            style:--partner={partner && session.colors.getPlayerBgColorValue(partner)}
            aria-label={`${session.getPlayerName(playerId)}: ${FACTIONS.map((faction) => `${court[faction]} ${FACTION_ADJECTIVES[faction]}`).join(', ')}, ${plural(player.cardsLeft(), 'card')}${passed ? ', passed' : ''}. Show the players`}
            onclick={onopen}
        >
            <span class="name" aria-hidden="true">
                <span class="called">{session.getPlayerName(playerId)}</span>
                {#if passed}<span class="passed">passed</span>{/if}
                {#if partner}<i class="partner"></i>{/if}
            </span>
            <span class="facts" aria-hidden="true">
                {#each FACTIONS as faction (faction)}
                    <span class="count">
                        <span {@attach courts.courtAt(playerId, faction)}
                            ><FollowerIcon {faction} size={15} /></span
                        >{court[faction]}
                    </span>
                {/each}
                <span class="cards"><i></i>{player.cardsLeft()}</span>
            </span>
        </button>
    {/each}
</div>

<style>
    .strip {
        display: flex;
        gap: 5px;
        padding: 3px 0 0 8px;
    }

    .chip {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        height: 40px;
        overflow: hidden;
        container-type: inline-size;
        border-radius: 5px;
        background: var(--kd-paper);
        color: var(--kd-ink);
        font-family: var(--kd-face);
        text-align: left;
    }

    .lit {
        box-shadow: 0 0 0 2px var(--kd-gold);
    }

    .name {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 0 6px;
        background: var(--own);
        color: var(--own-ink);
        font-size: 13px;
        font-weight: 700;
        line-height: 18px;
    }

    .called {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .passed {
        font-size: 11px;
        font-weight: 500;
    }

    /* The colour of the player they share the crown with. */
    .partner {
        flex-shrink: 0;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--partner);
        box-shadow: 0 0 0 1.5px var(--own-ink);
    }

    .facts {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 22px;
        padding: 0 6px;
        font-size: 16px;
        font-weight: 700;
        font-variant-numeric: lining-nums;
        line-height: 1;
    }

    .count,
    .cards {
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    .count span {
        display: inline-flex;
    }

    .cards {
        color: var(--kd-ink-quiet);
        font-size: 14px;
    }

    .cards i {
        width: 9px;
        height: 12px;
        border-radius: 2px;
        background: #37415a;
        box-shadow: inset 0 0 0 1px #e6c471;
    }

    @container (max-width: 100px) {
        .facts {
            padding: 0 4px;
            font-size: 14px;
        }

        .passed {
            display: none;
        }

        .cards {
            display: none;
        }
    }
</style>
