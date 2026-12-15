<script lang="ts">
    import { MachineState } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { factionLabel } from '$lib/model/names.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'
    import { flip } from 'svelte/animate'
    import { prefersReducedMotion } from 'svelte/motion'
    import HandCard from './HandCard.svelte'
    import { receiveCard, sendCard } from './handFlight.js'

    // Along the bottom of the table: the hand fanned, the bid cards waiting to be taken, the
    // piles. A card played rises over the hand while its powers are used, then goes to the
    // discard pile; taken back, it returns to the hand.
    const session = getGameSession()
    const game = $derived(session.gameState)
    const faction = $derived(session.shownHandFaction)
    const hand = $derived(faction?.hand ?? [])
    const acting = $derived(session.actingFaction?.id === faction?.id && faction !== undefined)
    const takingBids = $derived(game.machineState === MachineState.TakingBidCards)
    const discard = $derived(session.shownDiscard)
    const topDiscard = $derived(discard.at(-1))
    // How far round from upright each card of the hand leans, and how far it rises, in a fan:
    // the outer cards stand on the strip's foot and those between rise in an arc above them.
    const LEAN = 3.5
    const DROP = 2.2
    const arcOf = (offset: number) => (offset * offset - ((hand.length - 1) / 2) ** 2) * DROP

    // A card in play rises above the hand only as far as the board leaves room: it never covers
    // the board drawn above, and shrinks to the room between the board and the table's foot when
    // it cannot rise at all, over the hand.
    const GAP = 6
    let fit: HTMLDivElement | undefined = $state()
    let room = $state({ bottom: 0, scale: 1 })

    // What the board shows that a card in play must not cover: its cards, pyramids, marks and
    // facing picker, not the empty wasteland round them.
    const BOARD_CONTENT = ['.card-shadow', '.pyramid', '.space-mark-band', '.picker']
        .map((part) => `svg.board ${part}`)
        .join(', ')

    // The lowest the board shows anything between `left` and `right` on screen, no lower than
    // the foot of the area it scrolls in.
    function boardFoot(left: number, right: number): number | undefined {
        const board = document.querySelector('svg.board')
        if (!board) return undefined
        let foot = -Infinity
        for (const part of document.querySelectorAll(BOARD_CONTENT)) {
            const box = part.getBoundingClientRect()
            if (box.right > left && box.left < right) foot = Math.max(foot, box.bottom)
        }
        for (let node = board.parentElement; node; node = node.parentElement) {
            const { overflowX, overflowY } = getComputedStyle(node)
            if ([overflowX, overflowY].some((value) => value !== 'visible')) {
                foot = Math.min(foot, node.getBoundingClientRect().bottom)
                break
            }
        }
        return foot
    }

    function placeInPlay(spot: HTMLDivElement) {
        if (!fit) return
        const strip = fit.getBoundingClientRect()
        const height = spot.offsetHeight
        const half = spot.offsetWidth / 2
        const middle = strip.left + strip.width / 2
        const foot = boardFoot(middle - half, middle + half) ?? -Infinity
        // How high the card's bottom may sit above the strip's foot, and how tall it may be.
        const free = strip.bottom - Math.max(foot, 0) - GAP
        const bottom = Math.max(0, Math.min(strip.height - GAP, free - height))
        const scale = height > 0 ? Math.min(1, free / height) : 1
        if (room.bottom !== bottom || room.scale !== scale) room = { bottom, scale }
    }

    function inPlaySpot(spot: HTMLDivElement) {
        const board = document.querySelector('svg.board')
        const observer = new ResizeObserver(() => placeInPlay(spot))
        observer.observe(spot)
        if (fit) observer.observe(fit)
        if (board) observer.observe(board)
        // Again once a move has played on the board, as pieces and cards slide into place.
        $effect(() => {
            void session.gameState
            void session.layout
            void session.view
            placeInPlay(spot)
            const later = setTimeout(() => placeInPlay(spot), 900)
            return () => clearTimeout(later)
        })
        return () => observer.disconnect()
    }

    // A tap on the strip away from its cards lets go, as a tap off the board does.
    function tapOff(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('button')) return
        session.letGo()
    }
    const swatch = $derived(
        faction ? (gnosticaPlayerColorPalette[faction.color]?.fill ?? faction.color) : undefined
    )
</script>

<div class="fit" role="presentation" onclick={tapOff} bind:this={fit}>
    <div
        class="in-play"
        aria-label="Cards in play"
        style:bottom="{room.bottom}px"
        style:scale={room.scale}
        {@attach inPlaySpot}
    >
        {#each session.cardsInPlay as cardId (cardId)}
            <div class="played" in:receiveCard={{ key: cardId }} out:sendCard={{ key: cardId }}>
                <HandCard {cardId} plain={session.plainFaces} />
            </div>
        {/each}
    </div>
    <div class="strip">
        {#if faction}
            <div class="hand" aria-label="Your hand">
                {#if session.myFactions.length > 1}
                    <span class="owner" style:--swatch={swatch}>
                        {factionLabel(session, faction.id)}
                    </span>
                {/if}
                <div class="cards fan">
                    {#each hand as cardId, index (cardId)}
                        {@const offset = index - (hand.length - 1) / 2}
                        <div
                            class="slot"
                            style:--tilt="{offset * LEAN}deg"
                            style:--drop="{arcOf(offset)}px"
                            in:receiveCard={{ key: cardId }}
                            out:sendCard={{ key: cardId }}
                            animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}
                        >
                            <HandCard
                                {cardId}
                                plain={session.plainFaces}
                                choosable={acting && session.playableCards.has(cardId)}
                                chosen={acting && session.picks.includes(cardId)}
                                liftable={session.cardsInPlay.length === 0}
                                onclick={() => session.tapHandCard(cardId)}
                            />
                        </div>
                    {/each}
                    {#if hand.length === 0}
                        <span class="empty">No cards</span>
                    {/if}
                </div>
            </div>
        {/if}
        {#if session.recallLimit > 0}
            <div class="pool" aria-label="Discard pile">
                <span class="owner">Discards: take up to {session.recallLimit}</span>
                <div class="cards discards">
                    {#each game.discard as cardId (cardId)}
                        <HandCard
                            {cardId}
                            plain={session.plainFaces}
                            choosable
                            chosen={session.picks.includes(cardId)}
                            onclick={() => session.tapDiscard(cardId)}
                        />
                    {/each}
                </div>
            </div>
        {/if}
        {#if takingBids && game.bidPool.length > 0}
            <div class="pool" aria-label="Bid cards">
                <span class="owner">Bid cards</span>
                <div class="cards">
                    {#each game.bidPool as cardId (cardId)}
                        <HandCard
                            {cardId}
                            plain={session.plainFaces}
                            choosable={session.canTakeBidCards}
                            chosen={session.picks.includes(cardId)}
                            onclick={() => session.tapPoolCard(cardId)}
                        />
                    {/each}
                </div>
            </div>
        {/if}
        <div class="piles">
            <div class="pile" title="Draw pile, {game.deck.remaining} cards">
                <div class="back"><span>{game.deck.remaining}</span></div>
                <span class="caption">Draw</span>
            </div>
            <div class="pile" title="Discard pile, {discard.length} cards">
                <div class="empty-pile"></div>
                <!-- The card under the top one, so the pile stays while a card lands or leaves. -->
                {#if discard.length > 1}
                    {@const under = discard.at(-2)}
                    {#if under !== undefined}
                        <div class="top">
                            <HandCard cardId={under} plain={session.plainFaces} />
                        </div>
                    {/if}
                {/if}
                {#each topDiscard === undefined ? [] : [topDiscard] as cardId (cardId)}
                    <div
                        class="top"
                        in:receiveCard={{ key: cardId }}
                        out:sendCard={{ key: cardId }}
                    >
                        <HandCard {cardId} plain={session.plainFaces} />
                    </div>
                {/each}
                <span class="count">{discard.length}</span>
                <span class="caption">Discards</span>
            </div>
        </div>
    </div>
</div>

<style>
    .fit {
        container-type: inline-size;
        position: relative;
    }

    .strip {
        /* Six cards fanned, half of each but the last covered, beside two piles a little smaller. */
        --gn-card-width: min(96px, calc((100cqi - 64px) / 5.8));
        --gn-pile-width: calc(var(--gn-card-width) * 0.78);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        gap: 14px;
        /* Below, room for the outer cards' lean. */
        padding: 10px 8px 9px;
    }

    .hand,
    .pool {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .cards {
        display: flex;
        align-items: flex-end;
        gap: 5px;
        min-height: calc(var(--gn-card-width) * 244 / 144);
    }

    /* Each card covers the right half of the one before, leaning out from a point below. */
    .fan {
        gap: 0;
        /* Room for the outer cards' lean. */
        padding: 0 calc(var(--gn-card-width) * 0.22);
    }

    .fan .slot + .slot {
        margin-left: calc(var(--gn-card-width) * -0.48);
    }

    .discards {
        max-width: 60cqi;
        overflow-x: auto;
        padding-top: 12px;
    }

    /* A card in play, blown up over the hand; taps pass to the board under it. */
    .in-play {
        --gn-card-width: min(170px, calc(min(96px, calc((100cqi - 64px) / 5.8)) * 1.75));
        position: absolute;
        left: 50%;
        z-index: 20;
        display: flex;
        gap: 10px;
        transform: translateX(-50%);
        transform-origin: 50% 100%;
        pointer-events: none;
    }

    .played {
        filter: drop-shadow(0 8px 14px rgb(0 0 0 / 0.55));
    }

    .owner {
        font-size: 11px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--gn-table-ink-quiet);
    }

    .owner::before {
        content: '';
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 5px;
        border-radius: 2px;
        background: var(--swatch, transparent);
        vertical-align: 0;
    }

    .empty {
        align-self: center;
        font-size: 13px;
        color: var(--gn-table-ink-quiet);
    }

    .piles {
        display: flex;
        gap: 10px;
        padding-left: 12px;
        border-left: 1px solid var(--gn-panel-rule);
    }

    .pile {
        --gn-card-width: var(--gn-pile-width);
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        width: var(--gn-card-width);
    }

    .top {
        position: absolute;
        top: 0;
        left: 0;
    }

    .count {
        position: absolute;
        right: -6px;
        top: -6px;
        z-index: 1;
        min-width: 20px;
        padding: 0 4px;
        border-radius: 10px;
        background: var(--gn-panel);
        box-shadow: inset 0 0 0 1px var(--gn-panel-edge);
        font-size: 12px;
        font-weight: 600;
        text-align: center;
        color: var(--gn-ink);
    }

    .back,
    .empty-pile {
        width: var(--gn-card-width);
        aspect-ratio: 144 / 244;
        border-radius: 6px;
    }

    .back {
        display: grid;
        place-items: center;
        background:
            radial-gradient(circle at 50% 45%, #6b4fa6 0 18%, transparent 19%),
            repeating-linear-gradient(45deg, #3a2a62 0 6px, #2c1f4c 6px 12px);
        border: 2px solid var(--gn-gold);
        box-shadow: 0 3px 6px rgb(0 0 0 / 0.45);
        color: var(--gn-ink);
        font-weight: 700;
    }

    .empty-pile {
        border: 1.5px dashed var(--gn-panel-rule);
    }

    .caption {
        font-size: 10px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        white-space: nowrap;
        color: var(--gn-table-ink-quiet);
    }

    @media (max-width: 639px) {
        .strip {
            --gn-card-width: min(84px, calc((100cqi - 32px) / 6));
            gap: 8px;
            padding: 8px 4px 4px;
        }

        .in-play {
            --gn-card-width: min(140px, calc(min(84px, calc((100cqi - 32px) / 6)) * 1.6));
        }

        .piles {
            gap: 6px;
            padding-left: 8px;
        }

        .caption {
            font-size: 9px;
            letter-spacing: 0.04em;
        }

        .cards {
            gap: 3px;
        }
    }
</style>
