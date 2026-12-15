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
    // The top of the discard pile, deep enough that every card discarded at once lands on it.
    const PILE_SHOWN = 8
    const pileTop = $derived(discard.slice(-PILE_SHOWN))

    // A card that arrives here sent from nowhere else was drawn when the draw pile shrank in the
    // change shown, for the same colour: it flies from the draw pile. Noted before the cards
    // arriving are laid down.
    let deck: HTMLButtonElement | undefined = $state()
    let deckSeen: { remaining: number; faction?: number } | undefined
    let drew = false
    $effect.pre(() => {
        const now = { remaining: game.deck.remaining, faction: faction?.id }
        drew =
            deckSeen !== undefined &&
            now.faction === deckSeen.faction &&
            now.remaining < deckSeen.remaining
        deckSeen = now
    })
    const fromDeck = () => (drew ? deck : undefined)
    // How far round from upright each card of the hand leans, and how far it rises, in a fan:
    // the outer cards stand on the strip's foot and those between rise in an arc above them.
    const LEAN = 3.5
    const DROP = 2.2

    // The hand's places, in order. The card played from the hand keeps its place while it is out,
    // so it rises from where it was and the hand does not close up under it until it is spent.
    // Where each card sat is remembered, so the place stays open while its powers are used.
    const homes = new Map<number, number>()
    let homesOf: number | undefined
    const slots = $derived.by(() => {
        if (homesOf !== faction?.id) {
            homes.clear()
            homesOf = faction?.id
        }
        hand.forEach((cardId, index) => homes.set(cardId, index))
        const held = hand.map((cardId) => ({ cardId, out: false }))
        const out = session.playedFromHand
        if (out === undefined || game.turn?.factionId !== faction?.id) return held
        const home = homes.get(out)
        if (home === undefined || hand.includes(out)) return held
        held.splice(Math.min(home, held.length), 0, { cardId: out, out: true })
        return held
    })
    const arcOf = (offset: number) => (offset * offset - ((slots.length - 1) / 2) ** 2) * DROP
    // Cards in play that did not come from the hand, turned over or copied. They lie upright on
    // the card played from the hand, the cards under them splayed out to the left, SPLAY degrees
    // apart; with no card out of the hand, as when the Fool is activated on the board, they show
    // centred over the hand.
    const SPLAY = 12
    const lifted = $derived(slots.some((slot) => slot.out))
    const extras = $derived(
        session.cardsInPlay.filter(
            (cardId) => !slots.some((slot) => slot.out && slot.cardId === cardId)
        )
    )
    const splayOf = (under: number) => -SPLAY * under

    // A card in play rises above the hand only as far as the board leaves room: it never covers
    // the board drawn above, and shrinks to the room between the board and the table's foot when
    // it cannot rise at all, over the hand.
    const GAP = 6
    const EDGE = 4
    let fit: HTMLDivElement | undefined = $state()
    let sizer: HTMLDivElement | undefined = $state()
    let room = $state({ bottom: 0, scale: 1 })
    // How the card played from the hand moves from its place to where it shows in play.
    let lift: { cardId?: number; x: number; y: number; scale: number } = $state({
        x: 0,
        y: 0,
        scale: 1
    })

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

    // How high above the strip's foot a card `height` tall, centred `centre` across the strip,
    // may stand, and how far it must shrink, to stay clear of the board.
    function roomAbove(centre: number, width: number, height: number) {
        const strip = fit!.getBoundingClientRect()
        const middle = strip.left + centre
        const foot = boardFoot(middle - width / 2, middle + width / 2) ?? -Infinity
        const free = strip.bottom - Math.max(foot, 0) - GAP
        return {
            bottom: Math.max(0, Math.min(strip.height - GAP, free - height)),
            scale: height > 0 ? Math.min(1, free / height) : 1
        }
    }

    function placeExtras(spot: HTMLDivElement) {
        if (!fit) return
        const next = roomAbove(fit.clientWidth / 2, spot.offsetWidth, spot.offsetHeight)
        if (room.bottom !== next.bottom || room.scale !== next.scale) room = next
    }

    // The card played from the hand, blown up to the size of a card in play, straight above its
    // place unless that would take it past the strip's side.
    function placeLift(cardId: number, slot: HTMLElement) {
        if (!fit || !sizer) return
        const width = sizer.offsetWidth
        const height = sizer.offsetHeight
        const from = slot.offsetLeft + slot.offsetWidth / 2
        // How far the cards splayed under the top one reach past its sides.
        const spread = height * Math.sin((SPLAY * extras.length * Math.PI) / 180)
        const half = width / 2 + spread + EDGE
        const across = fit.clientWidth
        const centre =
            across < 2 * half ? across / 2 : Math.min(Math.max(from, half), across - half)
        const { bottom, scale } = roomAbove(centre, width + 2 * spread, height)
        const next = {
            cardId,
            x: centre - from,
            y: fit.clientHeight - bottom - (slot.offsetTop + slot.offsetHeight),
            scale: (width / slot.offsetWidth) * scale
        }
        if (Object.entries(next).some(([key, value]) => lift[key as keyof typeof lift] !== value)) {
            lift = next
        }
    }

    // Measures again whenever the strip, the board or the card resizes, and once a move has
    // played on the board, as pieces and cards slide into place.
    function remeasure(place: () => void, ...observed: (Element | null | undefined)[]) {
        const observer = new ResizeObserver(place)
        for (const node of [fit, document.querySelector('svg.board'), ...observed]) {
            if (node) observer.observe(node)
        }
        $effect(() => {
            void session.gameState
            void session.layout
            void session.view
            place()
            const later = setTimeout(place, 900)
            return () => clearTimeout(later)
        })
        return () => observer.disconnect()
    }

    function extrasSpot(spot: HTMLDivElement) {
        return remeasure(() => placeExtras(spot), spot)
    }

    const lifting = (cardId: number) => (node: HTMLElement) => {
        const slot = node.parentElement!
        const stop = remeasure(() => placeLift(cardId, slot), slot)
        return () => {
            stop()
            if (lift.cardId === cardId) lift = { x: 0, y: 0, scale: 1 }
        }
    }

    // A tap on the strip away from its cards lets go, as a tap off the board does.
    function tapOff(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('button')) return
        session.letGo()
    }
    const deckLabel = $derived.by(() => {
        switch (session.deckAction) {
            case 'draw':
                return `Draw ${session.drawRoom}`
            case 'turnOver':
                return 'Turn over the top card'
            case 'lay':
                return 'Lay the top card'
            default:
                return undefined
        }
    })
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
        {@attach extrasSpot}
    >
        <div class="sizer" bind:this={sizer}></div>
        {#each lifted ? [] : extras as cardId (cardId)}
            <div
                class="played"
                in:receiveCard={{ key: cardId, from: fromDeck }}
                out:sendCard={{ key: cardId }}
            >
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
                    {#each slots as { cardId, out }, index (cardId)}
                        {@const offset = index - (slots.length - 1) / 2}
                        <div
                            class="slot"
                            class:out
                            style:--tilt="{out ? splayOf(extras.length) : offset * LEAN}deg"
                            style:--drop="{out ? 0 : arcOf(offset)}px"
                            animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}
                        >
                            <div
                                class="lift"
                                style:transform={lift.cardId === cardId
                                    ? `translate(${lift.x}px, ${lift.y}px) scale(${lift.scale})`
                                    : undefined}
                                in:receiveCard={{ key: cardId, from: fromDeck }}
                                out:sendCard={{ key: cardId }}
                                {@attach out ? lifting(cardId) : undefined}
                            >
                                <HandCard
                                    {cardId}
                                    plain={session.plainFaces}
                                    choosable={!out && acting && session.playableCards.has(cardId)}
                                    chosen={!out && acting && session.picks.includes(cardId)}
                                    liftable={session.cardsInPlay.length === 0}
                                    onclick={() => session.tapHandCard(cardId)}
                                />
                                {#if out}
                                    {#each extras as above, index (above)}
                                        <div
                                            class="above"
                                            style:--tilt="{splayOf(extras.length - 1 - index)}deg"
                                            in:receiveCard|global={{
                                                key: above,
                                                from: fromDeck
                                            }}
                                            out:sendCard|global={{ key: above }}
                                        >
                                            <HandCard cardId={above} plain={session.plainFaces} />
                                        </div>
                                    {/each}
                                {/if}
                            </div>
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
            <div class="pile">
                <!-- Every draw is a tap here: a draw shows hidden cards and cannot be undone. -->
                <button
                    type="button"
                    class="back"
                    class:live={deckLabel !== undefined}
                    bind:this={deck}
                    aria-disabled={deckLabel === undefined}
                    aria-label={deckLabel ?? `Draw pile, ${game.deck.remaining} cards`}
                    title={deckLabel ?? `Draw pile, ${game.deck.remaining} cards`}
                    onclick={() => session.tapDeck()}><span>{game.deck.remaining}</span></button
                >
                <span class="caption">Draw</span>
            </div>
            <div class="pile" title="Discard pile, {discard.length} cards">
                <div class="empty-pile"></div>
                {#each pileTop as cardId (cardId)}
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

    /* Each card covers the right half of the one before, leaning out from a point below. The
       fan keeps the width of a full hand, so the piles beside it stay put as cards come and go. */
    .fan {
        justify-content: center;
        gap: 0;
        /* Room for the outer cards' lean. */
        padding: 0 calc(var(--gn-card-width) * 0.22);
        min-width: calc(var(--gn-card-width) * (1 + 5 * 0.52 + 2 * 0.22));
        box-sizing: border-box;
    }

    .fan .slot + .slot {
        margin-left: calc(var(--gn-card-width) * -0.48);
    }

    /* The card played rises from its place, over the hand and the cards beside it; taps pass to
       the board under it. */
    .slot.out {
        position: relative;
        z-index: 20;
        pointer-events: none;
    }

    .lift {
        position: relative;
        transform-origin: 50% 100%;
        transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .out .lift {
        filter: drop-shadow(0 8px 14px rgb(0 0 0 / 0.55));
    }

    .above {
        position: absolute;
        inset: 0;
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

    /* The size of a card in play, for the card played from the hand to grow to. */
    .sizer {
        position: absolute;
        width: var(--gn-card-width);
        aspect-ratio: 144 / 244;
        visibility: hidden;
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
        padding: 0;
        font: inherit;
        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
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

    /* The pile to tap to draw: marked as a choosable card is, and raised a little. */
    .back.live {
        cursor: pointer;
        transform: translateY(-6px);
        outline: 2px solid var(--gn-mark);
        outline-offset: 2px;
        box-shadow:
            0 3px 6px rgb(0 0 0 / 0.45),
            0 0 14px 2px rgb(94 240 255 / 0.45);
    }

    @media (hover: hover) {
        .back.live:hover {
            transform: translateY(-9px);
        }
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
