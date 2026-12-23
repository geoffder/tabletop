<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Popover } from 'flowbite-svelte'
    import { orangePawnsFromConfig, sizeFromConfig, whitePawnsFromConfig } from '@tabletop/fendo'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // A (?) chip that opens a short rules reference.
    let { reference }: { reference: string } = $props()

    const session = getGameSession()
    const uid = $props.id()
    const chipId = `legend-${uid}`
    const OFFSET = 6

    const size = $derived(sizeFromConfig(session.game.config))
    const majority = $derived(Math.floor((size * size) / 2) + 1)
    const whitePawns = $derived(whitePawnsFromConfig(session.game.config))
    const orangePawns = $derived(orangePawnsFromConfig(session.game.config))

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

<button type="button" id={chipId} class="chip" aria-label="Rules reference">?</button>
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
    <div class="legend fendo-panel" {@attach fitBelowHeader}>
        <section>
            <h3>Goal</h3>
            <p>
                Close off more of the board than your opponent. An area of squares fenced all round
                with exactly one pawn inside is closed and belongs to that pawn's colour. When no
                open area is left, the player whose areas hold more squares wins.
                {#if size > 7}
                    On this {size}×{size} board, the first to hold {majority} squares wins at once.
                {/if}
            </p>
        </section>
        <section>
            <h3>Your turn</h3>
            <p>
                Either choose one of your pawns in the open area, move it if you like, and build a
                fence on an empty side of its square; or place a pawn from your hand on an empty
                square that one of your pawns in the open area could reach in one move. White moves
                first. A player with no action passes.
            </p>
        </section>
        <section>
            <h3>Moving</h3>
            <p>
                A pawn moves any distance in a straight line along a row or column, turning once at
                a right angle if you like, never over a pawn or across a fence. It may only stop
                where a fence can then be built.
            </p>
        </section>
        <section>
            <h3>Fences</h3>
            <p>
                A fence that closes off an area must leave exactly one pawn inside it: never an
                empty area, and never two areas each holding several pawns. The board's edge is a
                fence already.
            </p>
        </section>
        {#if whitePawns < 7 || orangePawns < 7}
            <section>
                <h3>Handicap</h3>
                <p>White plays with {whitePawns} pawns and Orange with {orangePawns}.</p>
            </section>
        {/if}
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
        font-family: var(--fendo-display);
        font-size: 15px;
        font-weight: 700;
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
        border-radius: 2px;
        font-family: var(--fendo-text);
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

    /* Headings in the display capitals over a hairline. */
    h3 {
        margin-bottom: 4px;
        padding-bottom: 2px;
        border-bottom: 1px solid var(--fendo-panel-rule);
        color: var(--fendo-ink);
        font-family: var(--fendo-display);
        font-weight: 700;
        font-size: 14px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
    }
</style>
