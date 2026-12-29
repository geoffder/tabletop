<script lang="ts">
    import { fade } from 'svelte/transition'
    import { ms } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Swords from './Swords.svelte'

    // A challenge called is a big deal, so a banner on the board carries it for as long as it
    // stands, in the bottom left corner where the board's fit leaves the same strip of wasteland
    // as under the zoom buttons, raised a little so it clears the top of the hand, a card played from there rising over it:
    // whose it is, or that this is its last turn, and the challenger's score against the target. The full
    // terms are its tooltip.
    const session = getGameSession()
    const game = $derived(session.gameState)
    const challenge = $derived(game.result ? undefined : game.challenge)
    // Addressed to the viewer when the challenge is their only colour's; otherwise by name.
    const you = $derived(
        challenge !== undefined &&
            session.myFactions.length === 1 &&
            session.myFactions[0]?.id === challenge.factionId
    )
    const whose = $derived(
        challenge ? (you ? 'Your' : session.describer.possessive(challenge.factionId)) : ''
    )
    const score = $derived(challenge ? game.scoreOf(challenge.factionId) : 0)
    const terms = $derived.by(() => {
        if (!challenge) return ''
        const who = you ? 'You' : session.factionLabel(challenge.factionId)
        const when = challenge.lastTurn ? 'the end of this turn' : 'the end of their next turn'
        return `${who} must have ${session.pointsToWin} points at ${when} to win, or ${you ? "you're" : 'is'} out.`
    })
</script>

{#if challenge}
    <div
        class="challenge"
        class:last={challenge.lastTurn}
        role="status"
        title={terms}
        in:fade={{ duration: ms(300) }}
        out:fade={{ duration: ms(150) }}
    >
        <Swords size={17} />
        <span class="what">{challenge.lastTurn ? 'Last turn' : `${whose} challenge`}</span>
        <span class="score">{score}/{session.pointsToWin}</span>
    </div>
{/if}

<style>
    /* A band like a ribbon of the game's own, ruled in gold above and below. */
    .challenge {
        position: absolute;
        left: 8px;
        bottom: 20px;
        /* Under the hand, which comes after it. */
        z-index: 0;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        max-width: calc(100% - 170px);
        height: 34px;
        padding: 0 12px 0 10px;
        border-radius: 6px;
        pointer-events: none;
        background: linear-gradient(100deg, #8e1a14, #c63a1f 60%, #de6a2a);
        box-shadow:
            inset 0 1px 0 rgb(255 205 140 / 0.7),
            inset 0 -1px 0 rgb(255 205 140 / 0.7),
            0 0 0 1px rgb(60 10 5 / 0.6),
            0 0 16px rgb(255 96 48 / 0.45),
            0 3px 8px rgb(0 0 0 / 0.45);
        color: #fff6e6;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        white-space: nowrap;
        text-shadow: 0 1px 2px rgb(0 0 0 / 0.45);
    }

    .challenge :global(svg) {
        flex: none;
    }

    .what {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .score {
        flex: none;
        padding-left: 8px;
        border-left: 1px solid rgb(255 225 190 / 0.45);
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
    }

    /* The last turn: deeper. Nothing on it moves: a constant animation repaints on every frame. */
    .challenge.last {
        background: linear-gradient(100deg, #5e080d, #b3141b 60%, #d6302a);
    }

    @media (max-width: 639px),
        (max-height: 520px) and (orientation: landscape) and (pointer: coarse) {
        .challenge {
            left: 6px;
            bottom: 16px;
            gap: 5px;
            height: 30px;
            /* Up to the zoom buttons, which take about 120 pixels at the right. */
            max-width: calc(100% - 128px);
            padding: 0 8px 0 7px;
            font-size: 12px;
            letter-spacing: 0.04em;
        }

        .score {
            padding-left: 6px;
        }
    }
</style>
