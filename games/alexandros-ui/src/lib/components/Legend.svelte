<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Popover } from 'flowbite-svelte'
    import AlexanderIcon from './AlexanderIcon.svelte'
    import Coin from './Coin.svelte'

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
                Score the most points. They come only from levies of taxes: each time anybody
                levies, every open space in a province you govern with a single guard brings you one
                point. Nothing more is scored at the end. The coin <Coin value={8} size={22} /> on a province
                is what it pays its governor each levy, and the one on a player is what all theirs pay.
                A coin ringed in blue lies on a province you could take now.
            </p>
        </section>
        <section>
            <h3>March</h3>
            <p>
                Start your turn by choosing a card, face up or from your hand. Alexander
                <AlexanderIcon size={24} /> goes to the nearest free space with its emblem and stops at
                any corner of it, by any of the shortest ways: the dashed lines are the others you could
                choose. Walls rise along the way he goes. A space is free if no wall is on a side of it
                and nobody stands on it or at a corner of it. A face-up card goes to your hand; one from
                your hand is spent.
            </p>
        </section>
        <section>
            <h3>Two actions</h3>
            <p>
                Then do two of these: draw a card or take a face-up one; occupy a province; recall
                one of your guards; or, once a turn, levy taxes.
            </p>
        </section>
        <section>
            <h3>Occupying</h3>
            <p>
                A province is land closed off by walls and the coast. Stand a guard on one of its
                emblems and play a card for each of the others. More guards can stand in for cards,
                but a province with two or more pays nothing.
            </p>
        </section>
        <section>
            <h3>Taking over</h3>
            <p>
                First play two cards of its emblem for each guard already there. With three or four
                players, whoever loses the province keeps half of the cards you played.
            </p>
        </section>
        <section>
            <h3>Taxes</h3>
            <p>
                Play a card of an emblem one of your guards stands on. Every player is paid for all
                their provinces, not only you.
            </p>
        </section>
        <section>
            <h3>The end</h3>
            <p>
                When a march needs more walls than the dark ones left, red ones finish it, and that
                turn is the last of the game. Its player still takes two actions, but the round is
                not played out: nobody else gets another turn. Or somebody reaches a hundred points,
                which ends the game at once.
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
        font-family: var(--sx-face);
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
        background: var(--sx-paper);
        box-shadow:
            0 0 0 2px var(--sx-ink),
            0 8px 24px rgb(0 0 0 / 0.5);
        color: var(--sx-ink);
        font-family: var(--sx-face);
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
        border-bottom: 1px solid rgb(29 21 18 / 0.3);
        color: var(--sx-ink);
        font-family: var(--sx-inscribed);
        font-size: 17px;
        letter-spacing: 0.04em;
    }
</style>
