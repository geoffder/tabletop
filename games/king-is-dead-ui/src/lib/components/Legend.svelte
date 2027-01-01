<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Popover } from 'flowbite-svelte'
    import {
        ActionCard,
        type Card,
        CUNNING_CARDS,
        usesCunningActions
    } from '@tabletop/king-is-dead'
    import { CARD_NAMES, CARD_RULES } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'
    import CardKey from './CardKey.svelte'

    // A (?) chip that opens a short rules reference.
    let { reference }: { reference: string } = $props()

    const session = getGameSession()
    const COMMON = [
        ActionCard.Assemble,
        ActionCard.Negotiate,
        ActionCard.Manoeuvre,
        ActionCard.Outmanoeuvre
    ]
    const SUPPORTS = [
        ActionCard.ScottishSupport,
        ActionCard.WelshSupport,
        ActionCard.EnglishSupport
    ]
    const cunning = $derived(usesCunningActions(session.game.config))
    const fourPlayers = $derived(session.gameState.players.length === 4)

    const uid = $props.id()
    const chipId = `legend-${uid}`
    const OFFSET = 6

    // Holds the panel to the screen below the header, so it never runs off a short phone. The
    // popover mounts its contents only while open, so this runs each time it opens.
    const fitBelowHeader: Attachment<HTMLElement> = (node) => {
        const fit = () => {
            // Measured from the header it opens under: the panel itself is placed a frame later.
            const below = document.querySelector(reference)?.getBoundingClientRect().bottom ?? 0
            // The visible area: a page wider than the phone stretches innerHeight past it.
            const view = window.visualViewport
            const bottom = view ? view.offsetTop + view.height : window.innerHeight
            const room = bottom - below - OFFSET - 8
            node.style.maxHeight = `${Math.max(160, Math.min(640, room))}px`
        }
        const frame = requestAnimationFrame(fit)
        const view = window.visualViewport ?? window
        view.addEventListener('resize', fit)
        return () => {
            cancelAnimationFrame(frame)
            view.removeEventListener('resize', fit)
        }
    }
</script>

{#snippet entries(cards: readonly Card[])}
    <dl>
        {#each cards as card (card)}
            <div>
                <span class="card"><CardFace {card} named={false} /></span>
                <span>
                    <dt>{CARD_NAMES[card]}</dt>
                    <dd>{CARD_RULES[card]}</dd>
                </span>
            </div>
        {/each}
    </dl>
{/snippet}

<button type="button" id={chipId} class="chip" aria-label="How to play">?</button>
<Popover
    {reference}
    triggeredBy={`#${chipId}`}
    trigger="click"
    placement="bottom-end"
    offset={OFFSET}
    arrow={false}
    class="z-50 border-0 bg-transparent shadow-none dark:border-0 dark:bg-transparent"
    classes={{ content: 'p-0' }}
>
    <div class="legend" {@attach fitBelowHeader}>
        <section>
            <h3>Goal</h3>
            <p>
                Eight regions, decided one after another. When the last has fallen, the faction that
                controls the most is the strongest, and the player with the most of its followers at
                court is crowned. Level on regions, the faction that won one last is the stronger.
            </p>
        </section>
        <section>
            <h3>Your turn</h3>
            <p>
                Play a card and do what it says, then summon a follower: take one from any region on
                the map to your court. Or pass. You have eight cards for the whole game, and each
                can be played once.
            </p>
        </section>
        <section>
            <h3>Power struggles</h3>
            <p>
                Once everyone has passed in a row, the region with the gold edge is decided: the
                faction with the most followers there takes control, and they all go back to the
                supply. With a tie, or nobody there, it falls into unrest. The seal on a region
                shows its place in the order, in the colour of whoever would win it now.
            </p>
        </section>
        <section>
            <h3>The French</h3>
            <p>
                A third region in unrest brings an invasion, and the game ends at once. Then the
                player with the most sets wins, a set being one follower of each faction.
            </p>
        </section>
        <section>
            <h3>Ties</h3>
            <p>
                For the crown: the most followers of the second strongest faction, then whoever
                first played all their cards, or has the fewest left. In an invasion: whoever played
                a card last.
            </p>
        </section>
        {#if fourPlayers}
            <section>
                <h3>Partners</h3>
                <p>
                    You play with the player opposite, who is named beside you on your player card.
                    If either of you is crowned, you both win. In an invasion your courts count
                    together.
                </p>
            </section>
        {/if}
        <section>
            <h3>Cards</h3>
            <CardKey />
            {#if cunning}
                {@render entries(COMMON)}
                <h4>Cunning actions</h4>
                <p class="lead">Each player has three of these twelve, dealt in secret.</p>
                {@render entries(CUNNING_CARDS)}
            {:else}
                {@render entries([...SUPPORTS, ...COMMON])}
            {/if}
            <p>
                If a card cannot be done in full, do as much of it as you can. Regions already
                decided are out of play. You may not undo another player’s Manoeuvre or Outmanoeuvre
                with the same card until another card has been played.
            </p>
        </section>
    </div>
</Popover>

<style>
    /* Drawn in the header's own ink, like the turn and Undo beside it. */
    .chip {
        display: flex;
        flex-shrink: 0;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 9999px;
        box-shadow: inset 0 0 0 1.5px currentColor;
        color: inherit;
        font-family: var(--kd-face);
        font-size: 15px;
        line-height: 1;
        letter-spacing: 0;
    }

    @media (hover: hover) {
        .chip:hover {
            background: color-mix(in srgb, currentColor 12%, transparent);
        }
    }

    .legend {
        width: min(480px, calc(100vw - 16px));
        max-height: min(70dvh, 640px);
        overflow-y: auto;
        padding: 12px 16px 14px;
        border-radius: 6px;
        background: var(--kd-paper);
        box-shadow:
            0 0 0 2px var(--kd-ink),
            0 8px 24px rgb(0 0 0 / 0.5);
        color: var(--kd-ink);
        font-family: var(--kd-face);
        font-size: 16px;
        line-height: 1.4;
        letter-spacing: normal;
        text-align: left;
    }

    @media (max-width: 359px) {
        .legend {
            padding: 10px 12px;
            font-size: 13px;
        }
    }

    section + section {
        margin-top: 10px;
    }

    h3 {
        margin-bottom: 4px;
        padding-bottom: 2px;
        border-bottom: 1px solid rgb(43 28 16 / 0.3);
        color: var(--kd-ink);
        font-family: var(--kd-gothic);
        font-size: 21px;
        line-height: 1.1;
    }

    h4 {
        margin-top: 14px;
        font-family: var(--kd-gothic);
        font-size: 19px;
        line-height: 1.1;
    }

    .lead {
        margin-bottom: 8px;
    }

    dl div {
        display: flex;
        gap: 12px;
        margin-bottom: 11px;
        line-height: 1.28;
    }

    /* Large enough to read the picture beside its rule. */
    .card {
        flex-shrink: 0;
        width: 92px;
        height: 103px;
    }

    dt {
        font-weight: 700;
    }
</style>
