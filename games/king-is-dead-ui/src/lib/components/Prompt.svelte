<script lang="ts">
    import {
        ActionCard,
        INSTABILITY_LIMIT,
        isResolveStruggle,
        MachineState,
        UNSTABLE
    } from '@tabletop/king-is-dead'
    import { historyEntries } from '$lib/history/historyEntries.js'
    import { CARD_BRIEFS, CARD_NAMES, FACTION_PEOPLES, REGION_NAMES } from '$lib/model/describe.js'
    import { promptFor } from '$lib/model/prompts.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'
    import GameEndPanel from './GameEndPanel.svelte'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import Followers from './Followers.svelte'

    // On the scroll over the hand: what to do now, and under it what has just happened or what the
    // card in question does.
    let { roomy = false }: { roomy?: boolean } = $props()

    const session = getGameSession()

    const latest = $derived.by(() => {
        const actions = session.actions.slice(0, session.gameState.actionCount)
        const before = session.gameState.struggles.length - actions.filter(isResolveStruggle).length
        return historyEntries(actions, before).at(-1)
    })

    const contested = $derived(session.gameState.undecided[0])
    const falls = $derived.by(() => {
        if (contested === undefined) return ''
        const leader = session.gameState.leaderIn(contested)
        const region = REGION_NAMES[contested]
        const last = session.gameState.isLastStruggle()
        if (leader !== UNSTABLE) {
            const won = `${region} goes to the ${FACTION_PEOPLES[leader]}`
            return last ? `${won} and the crown is settled` : won
        }
        if (!last) return `${region} falls into unrest`
        return session.gameState.unstableCount() + 1 >= INSTABILITY_LIMIT
            ? `${region} falls into unrest and the French invade`
            : `${region} falls into unrest and the crown is settled`
    })

    const over = $derived(session.gameState.result !== undefined || session.gameCall !== undefined)
    const activeId = $derived(session.gameState.activePlayerIds[0])
    const passed = $derived(session.gameState.passedPlayerIds.length)
</script>

{#snippet before()}
    {#if latest}<HistoryEntryLine entry={latest} brief />{/if}
{/snippet}

<div class="prompt" class:roomy>
    {#if session.isViewingHistory}
        <div class="words">
            <p class="main told">{@render before()}</p>
        </div>
    {:else if over}
        <GameEndPanel {roomy} />
    {:else if session.cardRead}
        <div class="words">
            <p class="sub read">
                <b>{CARD_NAMES[session.cardRead]}.</b>
                {CARD_BRIEFS[session.cardRead]}
            </p>
        </div>
    {:else if session.chosenCard}
        <div class="words">
            {#if session.choosingSpied}
                <p class="main">Choose a card to copy</p>
            {:else if session.isIdle}
                <p class="main">This has no effect now</p>
                <p class="sub">You may play it just to summon</p>
            {:else if session.effectCard}
                <p class="main">
                    {#if session.choices.size === 0}
                        {CARD_NAMES[session.chosenCard]}
                    {:else if session.effectCard === ActionCard.Assemble}
                        Choose where the <Followers
                            factions={session.arrivalsLeft.slice(0, 1)}
                            size={22}
                        /> goes
                    {:else}
                        {promptFor(
                            session.effectCard,
                            [...session.choices.values()],
                            session.picks.length
                        )}
                    {/if}
                </p>
                {#if roomy}<p class="sub">{CARD_BRIEFS[session.effectCard]}</p>{/if}
            {/if}
        </div>
        {#if session.choosingSpied}
            <div class="buttons copying">
                {#each session.spiedPlayerIds as playerId (playerId)}
                    {@const card = session.gameState.getPlayerState(playerId).topCard()}
                    {#if card}
                        <button
                            type="button"
                            class="copies"
                            style:--own={session.colors.getPlayerBgColorValue(playerId)}
                            aria-label={`Copy ${CARD_NAMES[card]}, played by ${session.getPlayerName(playerId)}`}
                            title={session.getPlayerName(playerId)}
                            onclick={() => session.chooseSpied(playerId)}
                        >
                            <CardFace {card} />
                        </button>
                    {/if}
                {/each}
            </div>
        {:else if session.isIdle}
            <div class="buttons">
                <button type="button" class="does" onclick={() => session.playIdly()}>Play</button>
            </div>
        {/if}
    {:else if session.canSummon}
        <div class="words">
            <p class="main">Summon a follower to your court</p>
            <p class="sub">{@render before()}</p>
        </div>
    {:else if session.canPass}
        <div class="words">
            <p class="main">
                {session.canPlay ? 'Play a card or pass' : 'You have nothing left to play'}
            </p>
            <p class="sub">
                {#if session.passDecides}If you pass, {falls}{:else}{@render before()}{/if}
            </p>
        </div>
        <div class="buttons">
            <button type="button" class="does" onclick={() => session.pass()}>Pass</button>
        </div>
    {:else}
        <div class="words">
            <p class="main">
                {#if activeId}
                    {session.getPlayerName(activeId)}
                    {session.gameState.machineState === MachineState.Summoning
                        ? 'is summoning a follower'
                        : 'is to play or pass'}{#if passed > 0 && !roomy}<small
                            >, {passed === 1 ? '1 pass' : `${passed} passes`} so far</small
                        >{/if}
                {/if}
            </p>
            <p class="sub">{@render before()}</p>
        </div>
    {/if}
</div>

<style>
    .prompt {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }

    .words {
        flex: 1;
        min-width: 0;
    }

    .main {
        font-family: var(--kd-gothic);
        font-size: 20px;
        line-height: 1.08;
        text-wrap: balance;
    }

    .told {
        font-family: var(--kd-face);
        font-size: 16px;
        line-height: 1.25;
    }

    .sub {
        display: -webkit-box;
        overflow: hidden;
        color: #5b4128;
        font-size: 13.5px;
        line-height: 1.2;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
    }

    /* Nothing else is on the scroll then. */
    .read {
        -webkit-line-clamp: 3;
        line-clamp: 3;
    }

    small {
        font-family: var(--kd-face);
        font-size: 14px;
    }

    .buttons {
        display: flex;
        flex-shrink: 0;
        gap: 7px;
    }

    .does {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 38px;
        padding: 4px 15px;
        border-radius: 6px;
        background: #7a2620;
        box-shadow:
            inset 0 0 0 1.5px var(--kd-gold),
            0 2px 4px rgb(43 28 16 / 0.4);
        color: #fbf3e0;
        font-family: var(--kd-gothic);
        font-size: 19px;
        line-height: 1;
        white-space: nowrap;
    }

    /* A card somebody played, over their colour. */
    .copies {
        width: 35px;
        height: 50px;
        padding-bottom: 4px;
        border-radius: 4px;
        background: var(--own);
        box-shadow:
            0 0 0 1.5px var(--own),
            0 0 0 4px var(--kd-mark),
            0 0 0 5px rgb(10 20 24 / 0.8);
    }

    .copying {
        gap: 13px;
        padding-right: 5px;
    }

    .roomy .copies {
        width: 64px;
        height: 90px;
        padding-bottom: 6px;
        margin: 6px 0 0 5px;
    }

    .copies:focus-visible,
    .does:focus-visible {
        outline: 3px solid var(--kd-mark);
        outline-offset: 2px;
    }

    @media (hover: hover) {
        .does:hover {
            background: #94332b;
        }
    }

    .roomy {
        flex-direction: column;
        align-items: stretch;
        justify-content: center;
    }

    .roomy .words {
        flex: none;
    }

    .roomy .main {
        font-size: 25px;
    }

    .roomy .told {
        font-size: 18px;
    }

    .roomy .sub {
        margin-top: 5px;
        font-size: 16px;
        -webkit-line-clamp: 4;
        line-clamp: 4;
    }

    .roomy .buttons {
        flex-wrap: wrap;
    }

    .roomy .does {
        min-height: 42px;
        min-width: 110px;
        font-size: 22px;
    }

    @container dock (max-width: 360px) {
        .prompt:not(.roomy) .main {
            font-size: 18px;
        }

        .prompt:not(.roomy) .sub {
            font-size: 13px;
        }

        .prompt:not(.roomy) .does {
            padding-inline: 11px;
        }
    }
</style>
