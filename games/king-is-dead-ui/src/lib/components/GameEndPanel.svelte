<script lang="ts">
    import { assertExists } from '@tabletop/common'
    import { Decider, EndReason, setsIn, teamCourt, type Team } from '@tabletop/king-is-dead'
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { FLEUR_PATH } from '$lib/board/heraldry.js'
    import { FACTION_PEOPLES, plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Shields from './Shields.svelte'

    let { roomy = false }: { roomy?: boolean } = $props()

    const session = getGameSession()

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }

    function names(team: Team): string {
        return team
            .map(({ playerId }) => nameOf(playerId))
            .toSorted((a, b) => Number(b === 'You') - Number(a === 'You'))
            .join(' and ')
    }

    const ending = $derived.by(() => {
        if (session.gameCall) return undefined
        const standing = session.gameState.standing()
        const [first] = standing.winners
        assertExists(first, 'A finished game names its winners')
        const several = standing.winners.length > 1 || first.length > 1
        const who = standing.winners.map(names).join(' and ')
        const invasion = standing.reason === EndReason.Invasion
        const singular = !several && who !== 'You'
        const title = invasion
            ? `${who} ${singular ? 'leads' : 'lead'} Britain against the French`
            : `${who} ${singular ? 'is' : 'are'} crowned`
        return { standing, title, invasion, first }
    })

    const reason = $derived.by(() => {
        if (ending === undefined) return ''
        const { standing, invasion, first } = ending
        const [strongest, second] = standing.ranking
        assertExists(strongest, 'There are three factions')
        const people = FACTION_PEOPLES[strongest.faction]
        switch (standing.decidedBy) {
            case Decider.Followers:
                return invasion
                    ? `The most sets of all three factions: ${setsIn(teamCourt(first)) || 'none whole'}`
                    : `The most support from the ${people}, who hold ${plural(strongest.regions, 'region')}`
            case Decider.SecondFaction:
                return `Level on the ${people}, ahead on the ${second ? FACTION_PEOPLES[second.faction] : ''}`
            case Decider.Plot:
                return 'Level with a rival, and the Plot settles it'
            case Decider.CardsPlayed:
                return 'Level on followers, and the first to have played their cards'
            case Decider.LatestCard:
                return 'Level on sets, and the last to have played a card'
            case Decider.Nothing:
                return 'Nothing tells them apart'
        }
    })
</script>

{#if ending === undefined}
    <CalledGameEnding class="text-[18px]" />
{:else}
    <div class="ending" class:roomy>
        {#if ending.invasion}
            <svg class="emblem" viewBox="-15 -18 30 35" aria-hidden="true">
                <path d={FLEUR_PATH} fill="#3a383d" stroke="#1e1d21"></path>
            </svg>
        {:else}
            <svg class="emblem crown" viewBox="0 0 64 48" aria-hidden="true">
                <path d="M8 40L3 13L19 25L32 5L45 25L61 13L56 40Z" fill="#e3ab2c"></path>
                <path d="M9 34H55"></path>
                <path d="M32 11.5L36 18L32 24.5L28 18Z" fill="#2d5da3"></path>
                {#each [[3, 12], [32, 5], [61, 12]] as [x, y] (x)}
                    <circle cx={x} cy={y} r="4.2" fill="#b5302a"></circle>
                {/each}
            </svg>
        {/if}
        <div class="words">
            <strong>{ending.title}</strong>
            <span class="reason">
                {reason}{#if ending.standing.plot}{'. '}{nameOf(ending.standing.plot.playerId)} turned
                    up the Plot for one more <Shields
                        factions={[ending.standing.plot.faction]}
                    />{/if}
            </span>
        </div>
    </div>
{/if}

<style>
    .ending {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }

    .words {
        min-width: 0;
    }

    .emblem {
        flex-shrink: 0;
        width: 44px;
        height: 38px;
    }

    .crown path,
    .crown circle {
        stroke: #5f3c1f;
        stroke-width: 2.2;
        stroke-linejoin: round;
    }

    .roomy {
        flex-direction: column;
        justify-content: center;
        gap: 8px;
        text-align: center;
    }

    .roomy .emblem {
        width: 84px;
        height: 62px;
    }

    .roomy strong {
        font-size: 27px;
    }

    strong {
        display: block;
        font-family: var(--kd-gothic);
        font-size: 1.35em;
        font-weight: 400;
        line-height: 1.1;
    }

    .reason {
        display: block;
        color: #5b4128;
        font-size: 14.5px;
        line-height: 1.25;
    }
</style>
