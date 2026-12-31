<script lang="ts">
    import { untrack } from 'svelte'
    import { DARK_WALLS, RED_WALLS } from '@tabletop/alexandros'
    import { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import Hand from './Hand.svelte'
    import Market from './Market.svelte'
    import PlayPlace from './PlayPlace.svelte'
    import Prompt from './Prompt.svelte'
    import WallIcon from './WallIcon.svelte'

    // The painted band under the map: the cards on offer, what to do now, and your hand.
    let { side = false }: { side?: boolean } = $props()

    const session = getGameSession()
    const animator = untrack(() => new DockAnimator(session))
    const dark = $derived(session.gameState.darkWallsLeft())
    const red = $derived(RED_WALLS + DARK_WALLS - session.gameState.walls.length - dark)
</script>

<div class="room" class:side>
    <div class="dock" class:side {@attach animator.attach}>
        <div class="offer">
            <Market {animator} />
            <span
                class="walls"
                class:low={dark <= 10}
                title={`${dark} dark walls left, then ${red} red ones end the game`}
            >
                <WallIcon red={dark === 0} /><span><b>{dark === 0 ? red : dark}</b> walls left</span
                >
            </span>
        </div>
        <div class="say">
            {#if session.acting && !session.chosenProvince}<PlayPlace {animator} />{/if}
            <Prompt />
        </div>
        {#if session.hand}
            <div class="yours">
                <span class="title" aria-hidden="true">Your hand</span>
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
        --sx-prompt-height: 88px;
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

    /* The cards that belong to nobody lie in a tray sunk into the clay; the hand is held over it. */
    .offer {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 7px 12px 9px 10px;
        border-radius: 8px;
        background: rgb(29 21 18 / 0.2);
        box-shadow: inset 0 0 0 1.5px rgb(29 21 18 / 0.45);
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

    .say > :global(.prompt) {
        flex: 1;
        min-width: 0;
    }

    .yours {
        display: flex;
        flex-direction: column;
        gap: 11px;
        grid-column: 3;
        min-width: 0;
    }

    /* The prompt reads on from the card in play beside it. */
    .say > :global(.prompt:not(.ended)) {
        justify-content: flex-start;
        text-align: left;
    }

    .title {
        font-size: 14px;
        font-weight: 700;
        line-height: 1;
        text-align: center;
    }

    .walls {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        min-width: 78px;
        font-size: 15px;
        line-height: 1;
        white-space: nowrap;
    }

    .walls.low b {
        color: #7a1410;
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

    /* A narrow dock has the prompt across its top, and the cards under it. */
    @container (max-width: 840px) {
        .dock {
            --sx-card-gap: 5px;
            --sx-card: clamp(38px, 12cqw, 58px);
            --sx-prompt-height: 72px;
            grid-template-columns: auto minmax(0, 1fr);
            gap: 6px 10px;
            padding: 14px 9px 7px;
        }

        .say {
            grid-column: 1 / -1;
            grid-row: 1;
            gap: 10px;
        }

        .offer {
            flex-direction: column;
            gap: 7px;
            padding: 6px 7px 5px;
        }

        .yours {
            grid-column: 2;
            justify-self: center;
            width: min(100%, 340px);
        }

        .walls {
            flex-direction: row;
            font-size: 14px;
        }
    }

    /* The narrowest phones wrap the prompt above its buttons. */
    @container (max-width: 330px) {
        .dock {
            --sx-prompt-height: 86px;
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

    /* Beside the map on a phone held sideways: laid out as on a narrow one, smaller. */
    .dock.side {
        --sx-card: 31px;
        --sx-card-gap: 5px;
        --sx-prompt-height: 84px;
        align-content: start;
        gap: 4px 8px;
        height: 100%;
        padding: 14px 6px 4px;
    }

    .side .title,
    .side .offer :global(.title) {
        font-size: 13px;
    }

    .side .walls {
        font-size: 13px;
    }

    .side .offer {
        gap: 6px;
        padding: 5px 6px 4px;
    }

    .side :global(.prompt) {
        gap: 3px 10px;
        font-size: 16px;
    }
</style>
