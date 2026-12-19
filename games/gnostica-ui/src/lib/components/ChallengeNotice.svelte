<script lang="ts">
    import { fade } from 'svelte/transition'
    import { ms } from '$lib/animators/tempo.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describerOf, factionLabel } from '$lib/model/names.js'
    import Swords from './Swords.svelte'

    // A challenge called is a big deal, so the board says so where a phone's player can't miss
    // it: a banner across the board as it is called and as its last turn begins, then a note at
    // the board's top right for as long as it stands.
    const session = getGameSession()
    const game = $derived(session.gameState)
    const challenge = $derived(game.result ? undefined : game.challenge)
    // Addressed to the viewer when the challenge is their only colour's; otherwise by name.
    const you = $derived(
        challenge !== undefined &&
            session.myFactions.length === 1 &&
            session.myFactions[0]?.id === challenge.factionId
    )
    const who = $derived(challenge ? factionLabel(session, challenge.factionId) : '')
    const whose = $derived(challenge ? describerOf(session).possessive(challenge.factionId) : '')

    const title = $derived(challenge?.lastTurn ? 'Last turn of the challenge' : 'Challenge!')
    const terms = $derived.by(() => {
        const points = `${game.target} points`
        if (challenge?.lastTurn) {
            return you
                ? `You need ${points} at the end of this turn to win, or you're out.`
                : `${who} needs ${points} at the end of this turn to win, or is out.`
        }
        return you
            ? `${points} at the end of your next turn wins. Short of it, you're out.`
            : `${points} at the end of ${whose} next turn wins. Short of it, ${who} is out.`
    })
    const note = $derived(
        challenge?.lastTurn
            ? `${you ? 'Your' : whose} last turn: ${game.target} to win, or out`
            : `${you ? 'Your' : whose} challenge: ${game.target} to win next turn`
    )

    // The banner plays when a challenge is called or reaches its last turn, and on coming to a
    // table where one stands; not while stepping through history.
    const key = $derived(challenge ? `${challenge.factionId}:${challenge.lastTurn}` : '')
    let bannerFor = $state('')
    $effect(() => {
        if (key && !session.isViewingHistory) bannerFor = key
    })
    const banner = $derived(key !== '' && bannerFor === key)
</script>

{#if challenge}
    {#if banner}
        {#key key}
            <div
                class="banner"
                class:last={challenge.lastTurn}
                role="status"
                onanimationend={() => (bannerFor = '')}
            >
                <div class="band">
                    <div class="call">
                        <Swords size={30} /><span>{title}</span><Swords size={30} />
                    </div>
                    <div class="terms">{terms}</div>
                </div>
            </div>
        {/key}
    {:else}
        <div
            class="note"
            class:last={challenge.lastTurn}
            in:fade={{ duration: ms(300) }}
            out:fade={{ duration: ms(150) }}
        >
            <Swords size={15} />
            <span>{note}</span>
        </div>
    {/if}
{/if}

<style>
    /* A band across the middle of the board that swells in, holds, and fades. */
    .banner {
        position: absolute;
        inset: 0;
        z-index: 30;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        animation: gn-banner 3.2s ease-out both;
    }

    .band {
        width: 100%;
        padding: 14px 16px 16px;
        text-align: center;
        background: linear-gradient(
            90deg,
            transparent,
            rgb(120 16 12 / 0.92) 12%,
            rgb(176 34 22 / 0.95) 50%,
            rgb(120 16 12 / 0.92) 88%,
            transparent
        );
        box-shadow:
            0 0 40px rgb(255 96 48 / 0.45),
            inset 0 1px 0 rgb(255 196 120 / 0.6),
            inset 0 -1px 0 rgb(255 196 120 / 0.6);
        color: #fff4e0;
    }

    .banner.last .band {
        background: linear-gradient(
            90deg,
            transparent,
            rgb(70 6 10 / 0.94) 12%,
            rgb(150 10 20 / 0.96) 50%,
            rgb(70 6 10 / 0.94) 88%,
            transparent
        );
    }

    .call {
        display: inline-flex;
        align-items: center;
        gap: 14px;
        font-size: clamp(22px, 5vw, 40px);
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        text-shadow:
            0 0 18px rgb(255 140 60 / 0.8),
            0 2px 3px rgb(0 0 0 / 0.5);
    }

    .terms {
        margin-top: 4px;
        font-size: clamp(13px, 2.2vw, 17px);
        font-weight: 600;
    }

    @keyframes gn-banner {
        0% {
            opacity: 0;
            transform: scale(1.35);
        }
        12% {
            opacity: 1;
            transform: scale(0.97);
        }
        18% {
            transform: scale(1);
        }
        82% {
            opacity: 1;
            transform: scale(1);
        }
        100% {
            opacity: 0;
            transform: scale(1.04);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .banner {
            animation-name: gn-banner-plain;
        }

        @keyframes gn-banner-plain {
            0%,
            100% {
                opacity: 0;
            }
            10%,
            85% {
                opacity: 1;
            }
        }
    }

    /* For as long as the challenge stands. */
    .note {
        position: absolute;
        top: 6px;
        right: 8px;
        z-index: 20;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: calc(100% - 16px);
        padding: 4px 10px;
        border-radius: 999px;
        pointer-events: none;
        background: linear-gradient(100deg, #b3261e, #e8572a);
        box-shadow:
            0 0 0 1px rgb(255 196 120 / 0.5),
            0 0 14px rgb(255 96 48 / 0.5),
            0 2px 6px rgb(0 0 0 / 0.5);
        color: #fff8ea;
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
    }

    .note span {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .note.last {
        background: linear-gradient(100deg, #7d0f12, #d01c22);
    }
</style>
