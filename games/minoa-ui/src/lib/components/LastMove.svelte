<script lang="ts">
    import { stickLook } from '$lib/board/sticks.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { SeatColor } from '@tabletop/minoa'

    // Under the sticks, a halo round the foot of each stick the last move put down; over them,
    // nothing yet. Gone while a move plays: the move draws its own.
    let { layer }: { layer: 'board' | 'top' } = $props()

    const session = getGameSession()
    const view = $derived(session.view)
    const move = $derived(session.moving ? undefined : session.lastMove)

    function footOf(line: number, color: SeatColor) {
        return stickLook(line, color, view)
    }
</script>

{#if move && layer === 'board'}
    {@const placed = stickLook(move.line, move.mover, view)}
    <g
        class="last-move tone-{move.mover.toLowerCase()}"
        transform="translate({placed.at.x} {placed.at.y})"
    >
        <path d={placed.foot} class="halo-under appear"></path>
        <path d={placed.foot} class="halo appear"></path>
    </g>
    {#if move.filled}
        {@const color = move.filled.color}
        {#each move.filled.lines as line (line)}
            {@const look = footOf(line, color)}
            <g
                class="last-move tone-{color.toLowerCase()}"
                transform="translate({look.at.x} {look.at.y})"
            >
                <path d={look.foot} class="halo-under appear"></path>
                <path d={look.foot} class="halo filled appear"></path>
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

    .appear {
        animation: appear 0.28s ease-out;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .appear {
            animation: none;
        }
    }
</style>
