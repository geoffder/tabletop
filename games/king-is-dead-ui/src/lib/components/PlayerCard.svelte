<script lang="ts">
    import { type Card, commonHand, FACTIONS, isCunningCard, setsIn } from '@tabletop/king-is-dead'
    import type { CourtFlights } from '$lib/animators/courtFlights.svelte.js'
    import { CARD_NAMES, FACTION_ADJECTIVES, plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'
    import FollowerIcon from './FollowerIcon.svelte'

    // A player's court, with how many followers of each faction are there, and under it their cards:
    // those still to play, and those played.
    let { playerId, courts }: { playerId: string; courts: CourtFlights } = $props()

    const session = getGameSession()

    const player = $derived(session.gameState.getPlayerState(playerId))
    const court = $derived(player.courtCounts())
    const sets = $derived(setsIn(court))
    const over = $derived(session.gameState.result !== undefined)
    const winner = $derived(over && session.gameState.winningPlayerIds.includes(playerId))
    const lit = $derived(over ? winner : session.gameState.activePlayerIds.includes(playerId))
    const partner = $derived(session.gameState.teamOf(playerId)[1])
    const note = $derived.by(() => {
        if (over) return winner ? 'Winner' : ''
        if (lit) return 'To play'
        if (player.cardsLeft() === 0) return 'No cards left'
        return session.gameState.passedPlayerIds.includes(playerId) ? 'Passed' : ''
    })
    const strongest = $derived(
        session.ranking.find(({ regions }, index) => index === 0 && regions > 0)?.faction
    )

    // Everyone starts with the same common cards, so a place for each shows which are gone. Cunning
    // actions show their backs until they are played, except to their owner.
    const cards = $derived.by(() => {
        const played = [...player.played]
        const common = commonHand(
            session.gameState.players.some(
                (each) => each.cunningLeft() > 0 || each.played.some(isCunningCard)
            )
        )
        const shown: { card?: Card; spent: boolean }[] = common.toReversed().map((card) => {
            const index = played.indexOf(card)
            if (index >= 0) played.splice(index, 1)
            return { card, spent: index >= 0 }
        })
        shown.reverse()
        shown.push(...played.map((card) => ({ card, spent: true })))
        const secret = Array.from({ length: player.cunningLeft() }, (_, index) => ({
            card: playerId === session.myPlayer?.id ? player.cunning?.[index] : undefined,
            spent: false
        }))
        shown.push(...secret)
        return shown
    })
</script>

<section class="player" class:lit>
    <header
        style:background={session.colors.getPlayerBgColorValue(playerId)}
        style:color={session.colors.getPlayerTextColorValue(playerId)}
    >
        <h3>
            {session.getPlayerName(playerId)}{#if partner}<small
                    >&ensp;with {session.getPlayerName(partner)}</small
                >{/if}
        </h3>
        <span class="note">{note}</span>
    </header>
    <div class="body">
        <div class="court">
            {#each FACTIONS as faction (faction)}
                <div
                    class="backing"
                    role="img"
                    aria-label={`${court[faction]} ${FACTION_ADJECTIVES[faction]} at court`}
                >
                    <span class="piece" {@attach courts.courtAt(playerId, faction)}>
                        <FollowerIcon {faction} size={42} />
                    </span>
                    <b>{court[faction]}</b>
                    {#if faction === strongest}
                        <svg
                            class="crown"
                            viewBox="0 0 24 16"
                            role="img"
                            aria-label="Strongest faction"
                        >
                            <path d="M2 14L1 3L7 8L12 1L17 8L23 3L22 14Z"></path>
                        </svg>
                    {/if}
                </div>
            {/each}
            <span
                class="sets"
                title="One follower of each faction makes a set. The most sets win if the French invade"
            >
                <b>{sets}</b>{sets === 1 ? 'set' : 'sets'}
            </span>
        </div>
        <div class="cards" aria-label={`${plural(player.cardsLeft(), 'card')} left to play`}>
            {#each cards as { card, spent }, index (index)}
                <span
                    class="card"
                    class:spent
                    title={card
                        ? `${CARD_NAMES[card]}${spent ? ', played' : ''}`
                        : 'A cunning action'}
                >
                    <CardFace {card} named={false} />
                </span>
            {/each}
        </div>
    </div>
</section>

<style>
    .player {
        color: var(--kd-ink);
        font-family: var(--kd-face);
    }

    header {
        display: flex;
        align-items: baseline;
        gap: 10px;
        padding: 4px 12px 4px;
        border-radius: 5px 5px 0 0;
        box-shadow: inset 0 0 0 1.5px rgb(43 28 16 / 0.55);
    }

    h3 {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--kd-gothic);
        font-size: 23px;
        line-height: 1.2;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .note {
        font-size: 15px;
        font-weight: 700;
    }

    .body {
        padding: 9px 12px 11px;
        border-radius: 0 0 5px 5px;
        background: var(--kd-paper);
        box-shadow: 0 2px 4px rgb(18 6 8 / 0.5);
    }

    .lit {
        border-radius: 5px;
        box-shadow: 0 0 0 2px var(--kd-gold);
    }

    .court {
        display: flex;
        align-items: center;
        gap: 14px;
    }

    .backing {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .piece {
        display: flex;
    }

    .backing b {
        font-family: var(--kd-gothic);
        font-size: 29px;
        font-weight: 400;
        line-height: 1;
    }

    .crown {
        position: absolute;
        top: -7px;
        left: 7px;
        width: 21px;
        height: 14px;
        fill: #ecb431;
        stroke: #4a2a10;
        stroke-width: 1.8;
        stroke-linejoin: round;
    }

    .sets {
        display: flex;
        gap: 4px;
        align-items: baseline;
        margin-left: auto;
        color: var(--kd-ink-quiet);
        font-size: 15px;
        font-variant-numeric: lining-nums;
    }

    .sets b {
        font-size: 18px;
    }

    .cards {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 4px;
        margin-top: 10px;
    }

    .card {
        aspect-ratio: 100 / 104;
    }

    .spent {
        opacity: 0.24;
    }

    small {
        font-family: var(--kd-face);
        font-size: 15px;
    }
</style>
