<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Popover } from 'flowbite-svelte'

    // A (?) chip that opens a short rules reference.
    let { reference }: { reference: string } = $props()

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
    <div class="legend" {@attach fitBelowHeader}>
        <section>
            <h3>Your turn</h3>
            <ul>
                <li>
                    Place one stick: a black stick on any free line inside the board, or one of your
                    own on a free line of the edge.
                </li>
                <li>
                    A black stick may not close off a region that touches no edge line. The board
                    marks those lines in thin red.
                </li>
            </ul>
        </section>
        <section>
            <h3>Regions</h3>
            <ul>
                <li>
                    Black sticks divide the board into regions. A region whose edge lines all hold
                    your colour is yours, and scores its triangles.
                </li>
                <li>
                    A region with a free edge line, or with two colours on its edge, scores for no
                    one.
                </li>
            </ul>
        </section>
        <section>
            <h3>The edge</h3>
            <ul>
                <li>
                    When a player places their last coloured stick and only one other player still
                    has some, that player's sticks fill every free edge line at once.
                </li>
            </ul>
        </section>
        <section>
            <h3>The end</h3>
            <ul>
                <li>
                    The game ends once every region belongs to a colour, or when the player to move
                    has no stick they can place.
                </li>
                <li>
                    Most triangles wins. With four players, partners facing each other (red with
                    yellow, blue with green) add their scores.
                </li>
            </ul>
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
        padding: 12px 14px;
        border: 1px solid var(--minoa-panel-edge);
        border-radius: 0.5rem;
        background: var(--minoa-panel);
        box-shadow: var(--minoa-panel-shadow);
        color: var(--minoa-ink);
        font-size: 14px;
        line-height: 1.35;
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
        color: var(--minoa-ink-quiet);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    ul {
        padding-left: 1.1em;
        list-style: disc;
    }

    li + li {
        margin-top: 2px;
    }
</style>
