<script lang="ts">
    import { untrack } from 'svelte'
    import { DARK_WALLS, RED_WALLS } from '@tabletop/alexandros'
    import { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'
    import Hand from './Hand.svelte'
    import Market from './Market.svelte'
    import Prompt from './Prompt.svelte'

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
                <i class:red={dark === 0}></i><b>{dark === 0 ? red : dark}</b> walls
            </span>
        </div>
        <div class="say"><Prompt /></div>
        {#if session.hand}
            <div class="yours"><Hand {animator} /></div>
        {/if}
        {#each animator.fliers as flier (flier.key)}
            <span
                class="flier"
                style:left={`${flier.from.left}px`}
                style:top={`${flier.from.top}px`}
                {@attach animator.flierAt(flier.key)}
            >
                <Card emblem={flier.emblem} />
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
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 6px 20px;
        padding: 19px 18px 10px;
        background: var(--sx-key-band), var(--sx-clay);
        color: var(--sx-ink);
        font-family: var(--sx-face);
    }

    .offer {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .say {
        grid-column: 2;
    }

    /* The hand lies in a tray of its own, apart from the cards on offer. */
    .yours {
        grid-column: 3;
        padding: 9px 12px 10px 10px;
        border-radius: 8px;
        background: rgb(29 21 18 / 0.2);
        box-shadow: inset 0 0 0 1.5px rgb(29 21 18 / 0.45);
    }

    .walls {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 15px;
        line-height: 1;
        white-space: nowrap;
    }

    .walls i {
        width: 24px;
        height: 7px;
        border-radius: 4px;
        background: var(--sx-ink);
    }

    .walls i.red {
        background: #a51d14;
    }

    .walls.low b {
        color: #7a1410;
    }

    .flier {
        position: absolute;
        z-index: 5;
        width: var(--sx-card);
        aspect-ratio: 62 / 84;
        pointer-events: none;
    }

    /* A narrow dock has the prompt across its top and eight cards in one row under it, whatever its
       width. */
    @container (max-width: 940px) {
        .dock {
            --sx-card-gap: clamp(4px, 1.3cqw, 9px);
            --sx-card: min(58px, calc((100cqw - 50px - 6 * var(--sx-card-gap)) / 8));
            --sx-prompt-height: 72px;
            grid-template-columns: auto minmax(0, 1fr);
            justify-content: space-between;
            gap: 4px 8px;
            padding: 14px 9px 9px;
        }

        .say {
            grid-column: 1 / -1;
            grid-row: 1;
        }

        .yours {
            grid-column: 2;
            align-self: start;
            justify-self: end;
            padding: 6px 8px 7px 6px;
        }

        .walls {
            font-size: 13px;
        }

        .walls i {
            width: 16px;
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

    .dock.side {
        --sx-card: 34px;
        --sx-card-gap: 6px;
        --sx-prompt-height: 64px;
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
        align-content: start;
        height: 100%;
        padding: 14px 8px 8px;
    }

    .side .say,
    .side .yours,
    .side .offer {
        grid-column: 1;
        justify-self: center;
    }

    .side .say {
        grid-row: 1;
    }

    .side :global(.prompt) {
        font-size: 16px;
    }
</style>
