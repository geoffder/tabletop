<script lang="ts">
    import { stickLook } from '$lib/board/sticks.js'
    import { LOOK_DESIGN } from '$lib/board/stickLooks.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // Under the sticks, a halo round the foot of each stick the last move put down; in the
    // walls-and-water design, over them, an outline round the top of each, which stays off the
    // water. Gone while a move plays: the move draws its own.
    const walls = LOOK_DESIGN === 'walls'

    const session = getGameSession()
    const view = $derived(session.view)
    const move = $derived(session.moving ? undefined : session.lastMove)
</script>

{#if move}
    {@const placed = stickLook(move.line, move.mover, view)}
    <g
        class="last-move tone-{move.mover.toLowerCase()}"
        transform="translate({placed.at.x} {placed.at.y})"
    >
        {#if walls}
            <path d={placed.top} class="rim-under appear"></path>
            <path d={placed.top} class="rim appear"></path>
        {:else}
            <path d={placed.foot} class="halo-under appear"></path>
            <path d={placed.foot} class="halo appear"></path>
        {/if}
    </g>
    {#if move.filled}
        {@const color = move.filled.color}
        {#each move.filled.lines as line (line)}
            {@const look = stickLook(line, color, view)}
            <g
                class="last-move tone-{color.toLowerCase()}"
                transform="translate({look.at.x} {look.at.y})"
            >
                {#if walls}
                    <path d={look.top} class="rim-under filled appear"></path>
                    <path d={look.top} class="rim filled appear"></path>
                {:else}
                    <path d={look.foot} class="halo-under appear"></path>
                    <path d={look.foot} class="halo filled appear"></path>
                {/if}
            </g>
        {/each}
    {/if}
{/if}

<style>
    .last-move {
        pointer-events: none;
    }

    .tone-red {
        --recent: var(--minoa-recent-red);
    }
    .tone-blue {
        --recent: var(--minoa-recent-blue);
    }
    .tone-yellow {
        --recent: var(--minoa-recent-yellow);
    }
    .tone-green {
        --recent: var(--minoa-recent-green);
    }

    /* A wide round-cornered band round the stick's foot, in the mover's colour over white, so it
       reads apart from the cyan choice marks. */
    .halo-under,
    .halo {
        fill: none;
        stroke-linejoin: round;
    }

    .halo-under {
        stroke: #ffffff;
        stroke-width: 13;
    }

    .halo {
        stroke: var(--recent);
        stroke-width: 9;
        stroke-opacity: 0.55;
    }

    .halo.filled {
        stroke-opacity: 0.35;
    }

    /* The outline round a placed piece's top: the mover's colour over white. */
    .rim-under,
    .rim {
        fill: none;
        stroke-linejoin: round;
    }

    .rim-under {
        stroke: #ffffff;
        stroke-width: 3.4;
        stroke-opacity: 0.9;
    }

    .rim {
        stroke: var(--recent);
        stroke-width: 1.8;
    }

    .rim-under.filled {
        stroke-width: 2.4;
        stroke-opacity: 0.7;
    }

    .rim.filled {
        stroke-width: 1.1;
    }

    .appear {
        animation: appear 0.28s ease-out;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        /* The outline round a placed piece's top: the mover's colour over white. */
        .rim-under,
        .rim {
            fill: none;
            stroke-linejoin: round;
        }

        .rim-under {
            stroke: #ffffff;
            stroke-width: 3.4;
            stroke-opacity: 0.9;
        }

        .rim {
            stroke: var(--recent);
            stroke-width: 1.8;
        }

        .rim-under.filled {
            stroke-width: 2.4;
            stroke-opacity: 0.7;
        }

        .rim.filled {
            stroke-width: 1.1;
        }

        .appear {
            animation: none;
        }
    }
</style>
