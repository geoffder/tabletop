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
    <div class="legend ac-panel" {@attach fitBelowHeader}>
        <section>
            <h3>Goal</h3>
            <p>
                Build the city together and cap three towers each. When no one can build, each
                capped tower scores its customers times its distance to the competition; the higher
                total wins.
            </p>
        </section>
        <section>
            <h3>Your turn</h3>
            <p>
                Build one tower or dome from your supply on an empty lot, then you may cap any
                uncapped tower in the city, the one just built included. Black builds first. Nobody
                caps after the game's last build. A builder who cannot build is passed over.
            </p>
        </section>
        <section>
            <h3>Streets</h3>
            <p>
                The empty lots are the streets. After every build they must still be one network
                joined side to side, never diagonally, and every structure must face onto it.
            </p>
        </section>
        <section>
            <h3>Zoning</h3>
            <p>
                A tile's first two structures match its guild colour; then towers of any guild may
                join them. Any tower may go on a black tile at any time. Domes stay on their own
                guild's tiles, unless none of those lots is open, when they may go on any open lot.
                The lot with the guild's emblem is built last on its tile.
            </p>
        </section>
        <section>
            <h3>Scoring</h3>
            <p>
                Distance is the number of empty lots crossed along the streets. A tower's customers
                are the structures of other guilds within 2; black domes always count. Its distance
                to the competition is to the nearest other tower of its guild. Each uncapped green
                tower pays the builder who capped the nearest red tower, and the nearest blue one,
                10 less twice the distance, up to 4 away.
            </p>
        </section>
        <section>
            <h3>On the board</h3>
            <p>
                Each tower's badge shows its value now. Point at a tower to see its customers ringed
                and the walk to its competition, or at a lot to see the build there: the badges show
                each tower's value after it. On a touch screen, the first touch shows the build and
                the second makes it. In the view menu, Planned streets shows the whole network as
                faint ghost roads, and Locked streets paves the lots nobody may build on now, as
                building there would split the streets or cut a structure off.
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
        font-family: var(--ac-face);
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
        border-radius: 4px;
        font-family: var(--ac-face);
        font-size: 14.5px;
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
        border-bottom: 1px solid rgb(20 30 50 / 0.22);
        color: var(--ac-ink);
        font-family: var(--ac-face);
        font-size: 14px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
    }
</style>
