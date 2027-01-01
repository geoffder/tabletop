<script lang="ts">
    import { type Card, commonHand, FACTIONS, isCunningCard, setsIn } from '@tabletop/king-is-dead'
    import type { CourtFlights } from '$lib/animators/courtFlights.svelte.js'
    import { CHARGES, TINCTURES } from '$lib/board/heraldry.js'
    import { CARD_NAMES, FACTION_ADJECTIVES, plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'

    // A charter under the seals of those who back its holder: a seal for each faction, with how many
    // of its followers are at court. The cards below are those still to play, and those played.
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
        <h3>{session.getPlayerName(playerId)}</h3>
        <span class="note">{note}</span>
    </header>
    <div class="body">
        {#if partner}
            <p class="partner">with <b>{session.getPlayerName(partner)}</b></p>
        {/if}
        <div class="cards" aria-label={`${plural(player.cardsLeft(), 'card')} left to play`}>
            {#each cards as { card, spent }, index (index)}
                <span
                    class="card"
                    class:spent
                    title={card
                        ? `${CARD_NAMES[card]}${spent ? ', played' : ''}`
                        : 'A cunning action'}
                >
                    <CardFace {card} />
                </span>
            {/each}
        </div>
    </div>
    <div class="seals">
        {#each FACTIONS as faction (faction)}
            <div
                class="seal"
                role="img"
                aria-label={`${court[faction]} ${FACTION_ADJECTIVES[faction]} at court`}
            >
                <span class="ribbon" style:background={TINCTURES[faction].dark}></span>
                <span class="wax" {@attach courts.courtAt(playerId, faction)}>
                    <svg viewBox="-26 -26 52 52" aria-hidden="true">
                        <path
                            d="M0-24.5C7-25.5 10.5-21.5 16-19C22.5-15 24-9 24.5-1C25.5 7 21.5 12 17.5 17C12.5 23 7 23.5-1 24.5C-9 25-13 20.5-18 16.5C-24 11-23.5 5.5-24.5-1.5C-25-9.5-20.5-13-16.5-18C-11.5-24.5-7-23.5 0-24.5Z"
                            fill={TINCTURES[faction].field}
                            stroke={TINCTURES[faction].dark}
                            stroke-width="1.6"
                        ></path>
                        <circle
                            r="18.4"
                            fill="none"
                            stroke={TINCTURES[faction].dark}
                            stroke-opacity="0.7"
                            stroke-width="1.5"
                        ></circle>
                        <path
                            d={CHARGES[faction]}
                            transform="scale(0.72)"
                            fill={TINCTURES[faction].charge}
                            stroke={TINCTURES[faction].dark}
                            stroke-width="1"
                        ></path>
                    </svg>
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
        padding: 8px 10px 30px;
        background: var(--kd-paper);
    }

    /* The foot of the charter is folded up, and the ribbons come through the fold. */
    .seals {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        height: 62px;
        margin-top: -23px;
        padding: 0 12px;
    }

    .seals::before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: 23px;
        border-radius: 0 0 3px 3px;
        background: linear-gradient(rgb(43 28 16 / 0.28), transparent 5px), var(--kd-paper);
        box-shadow: 0 2px 4px rgb(18 6 8 / 0.5);
    }

    .lit header,
    .lit .body {
        box-shadow:
            -2px 0 0 var(--kd-gold),
            2px 0 0 var(--kd-gold);
    }

    .lit header {
        box-shadow:
            0 -2px 0 var(--kd-gold),
            -2px 0 0 var(--kd-gold),
            2px 0 0 var(--kd-gold),
            inset 0 0 0 1.5px rgb(43 28 16 / 0.55);
    }

    .lit .seals::before {
        box-shadow:
            0 2px 0 var(--kd-gold),
            -2px 0 0 var(--kd-gold),
            2px 0 0 var(--kd-gold);
    }

    .partner {
        margin-bottom: 6px;
        font-size: 15px;
        line-height: 1;
    }

    .cards {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 4px;
    }

    .card {
        aspect-ratio: 100 / 132;
    }

    .spent {
        opacity: 0.26;
    }

    .seal {
        position: relative;
        display: flex;
        align-items: center;
        gap: 5px;
        height: 62px;
        padding-top: 20px;
    }

    .ribbon {
        position: absolute;
        top: 7px;
        left: 13px;
        width: 14px;
        height: 26px;
    }

    .wax {
        position: relative;
        width: 40px;
        height: 40px;
    }

    .seal b {
        position: relative;
        margin-top: 7px;
        color: var(--kd-pale);
        font-family: var(--kd-gothic);
        font-size: 28px;
        font-weight: 400;
        line-height: 1;
    }

    .crown {
        position: absolute;
        top: -1px;
        left: 11px;
        width: 19px;
        height: 13px;
        fill: #d9a93a;
        stroke: #5f3c1f;
        stroke-width: 1.6;
        stroke-linejoin: round;
    }

    .sets {
        position: relative;
        display: flex;
        gap: 4px;
        align-items: baseline;
        margin: 32px 0 0 auto;
        color: var(--kd-quiet);
        font-size: 15px;
        font-variant-numeric: lining-nums;
    }

    .sets b {
        font-size: 18px;
    }
</style>
