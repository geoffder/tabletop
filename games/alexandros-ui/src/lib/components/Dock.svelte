<script lang="ts">
    import { untrack } from 'svelte'
    import { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import Count from './Count.svelte'
    import Hand from './Hand.svelte'
    import Market from './Market.svelte'
    import PlayPlace from './PlayPlace.svelte'
    import Prompt from './Prompt.svelte'
    import WallCorner from './WallCorner.svelte'

    // The painted band under the map: the cards on offer, what to do now, and your hand.
    let { side = false }: { side?: boolean } = $props()

    const session = getGameSession()
    const animator = untrack(() => new DockAnimator(session))
    const dark = $derived(session.gameState.darkWallsLeft())
</script>

<div class="room" class:side>
    <div class="dock" class:side {@attach animator.attach}>
        <div class="offer">
            <Market {animator} />
            <span
                class="walls"
                role="img"
                aria-label={session.onLastTurn ? 'Last turn' : `${dark} dark walls left`}
                title={`${dark} dark walls left. The turn that first needs a red one is the last of the game`}
            >
                <span class="stone">
                    <WallCorner useRed={dark === 0} />
                    {#if dark > 0}<span class="many"><Count value={dark} /></span>{/if}
                </span>
                {session.onLastTurn ? 'Last turn' : dark > 0 ? 'walls left' : 'no walls left'}
            </span>
        </div>
        <div class="say" class:alone={!session.hand}>
            {#if session.acting}<PlayPlace {animator} />{/if}
            <Prompt />
        </div>
        {#if session.hand}
            <div class="yours">
                <Hand {animator} />
            </div>
        {/if}
        {#each animator.fliers as flier (flier.key)}
            <span class="flier" {@attach animator.flierAt(flier.key)}>
                {#if flier.emblem}<span class="front"><Card emblem={flier.emblem} /></span>{/if}
                {#if flier.turnsOver || !flier.emblem}<span class="back"><Card /></span>{/if}
            </span>
        {/each}
    </div>
</div>

<style>
    /* The dock is laid out by its own width: beside a side column it is far narrower than the page. */
    .room {
        container-type: inline-size;
    }

    .room.side {
        flex: 1;
    }

    .dock {
        --sx-card: 58px;
        --sx-card-gap: 9px;
        --sx-prompt-height: 95px;
        position: relative;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) clamp(230px, 28cqw, 300px);
        align-items: center;
        gap: 6px 20px;
        padding: 17px 18px 6px;
        background: var(--sx-key-band), var(--sx-clay);
        color: var(--sx-ink);
        font-family: var(--sx-face);
    }

    /* The cards that belong to nobody, and how long the walls will last. */
    .offer {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 9px 4px 9px 6px;
    }

    .say {
        display: flex;
        grid-column: 2;
        align-items: center;
        gap: 14px;
        min-width: 0;
        /* As tall with a card in play as without one. */
        min-height: max(var(--sx-prompt-height), calc(var(--sx-card) * 1.36));
    }

    .alone {
        grid-column: 2 / -1;
    }

    .say > :global(.prompt) {
        flex: 1;
        min-width: 0;
    }

    .yours {
        grid-column: 3;
        min-width: 0;
    }

    /* The prompt reads on from the card in play beside it. */
    .say > :global(.prompt:not(.ended)) {
        justify-content: flex-start;
        text-align: left;
    }

    .walls {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        min-width: 78px;
        font-size: 15px;
        line-height: 1;
        white-space: nowrap;
    }

    .stone {
        position: relative;
    }

    .many {
        position: absolute;
        top: -14px;
        right: -4px;
    }

    .flier {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 5;
        width: var(--sx-card);
        aspect-ratio: 62 / 84;
        border-radius: 10%;
        box-shadow: 0 5px 10px rgb(29 21 18 / 0.5);
        pointer-events: none;
    }

    .front,
    .back {
        position: absolute;
        inset: 0;
    }

    .flier:global(.face-down) .front,
    .flier:not(:global(.face-down)) .front + .back {
        visibility: hidden;
    }

    /* A narrow dock keeps low, to leave the height to the map: the prompt in one row across its
       top, a small card in play beside it, and one row of cards under it. */
    @container (max-width: 840px) {
        .dock {
            --sx-card-gap: 5px;
            --sx-pile-room: 11px;
            --sx-card: clamp(36px, 10.2cqw, 52px);
            --sx-play: 30px;
            --sx-wall: 50px;
            --sx-count: 18px;
            --sx-raise: -8%;
            --sx-prompt-height: 41px;
            grid-template-columns: auto minmax(0, 1fr);
            align-items: end;
            gap: 4px 10px;
            padding: 13px 8px 4px;
            background-size:
                100% 2px,
                20px 9px,
                auto;
        }

        .say {
            grid-column: 1 / -1;
            grid-row: 1;
            gap: 9px;
            min-height: var(--sx-prompt-height);
        }

        .offer {
            gap: 8px;
            padding: 4px 7px 5px 6px;
        }

        .yours {
            grid-column: 2;
            justify-self: center;
            width: min(100%, 340px);
        }

        .walls {
            width: min-content;
            min-width: 32px;
            gap: 4px;
            font-size: 13px;
            text-align: center;
            white-space: normal;
        }
    }

    /* The narrowest phones take three lines for the longest prompts. */
    @container (max-width: 330px) {
        .dock {
            --sx-prompt-height: 54px;
        }
    }

    /* The phone's game column keeps 8px clear at its right edge alone. */
    @media (max-width: 639px) {
        .room {
            margin-left: 8px;
        }

        .dock {
            border-radius: 0 0 8px 8px;
        }
    }

    /* Beside the map on a phone held sideways, where it has height but little width. */
    .dock.side {
        --sx-card: 31px;
        --sx-prompt-height: 84px;
        align-content: start;
        height: 100%;
        padding: 14px 6px 4px;
    }

    .side .offer {
        flex-direction: column;
        gap: 6px;
        padding: 5px 6px 4px;
    }

    .side .many {
        position: static;
    }

    .side .stone {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .side .walls {
        flex-direction: row;
        width: auto;
        white-space: nowrap;
    }
</style>
