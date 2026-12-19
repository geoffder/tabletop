<script lang="ts">
    import { Popover } from 'flowbite-svelte'
    import { isUsePower, MachineState, UseKind } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { factionLabel } from '$lib/model/names.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'
    import { flip } from 'svelte/animate'
    import { prefersReducedMotion } from 'svelte/motion'
    import HandCard from './HandCard.svelte'
    import { receiveCard, sendCard } from './handFlight.js'
    import PowerCoin from './PowerCoin.svelte'
    import { evenRows, pileGroups } from '$lib/model/pileGroups.js'
    import { MediaQuery } from 'svelte/reactivity'
    import cardBack from '$lib/images/card-back.webp'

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
    // Cards the Star or the Tower may take from the discard pile, chosen in its view. The card in
    // play is among them, being in the discard pile already.
    const offering = $derived(acting && session.offeredDiscards.size > 0)
    const viewed = $derived([
        ...discard,
        ...[...session.offeredDiscards.keys()].filter((cardId) => !discard.includes(cardId))
    ])
    // The whole discard pile laid out to look through, by suit and rank: its order plays no
    // part in the rules, as Judgement, the Tower and the Star take any card from it.
    const discardGroups = $derived(pileGroups(viewed))
    // The card in play may be one of them, and a tap on it there uses it, as one in the view.
    const offeredInPlay = (cardId: number) => offering && session.offeredDiscards.has(cardId)
    let viewOpen = $state(false)
    function chooseFromView(cardId: number) {
        viewOpen = false
        session.tapDiscard(cardId)
    }
    // Each group's cards overlap as the hand's do, in rows no wider than the view.
    const narrow = new MediaQuery('max-width: 639px')
    const perRow = $derived(narrow.current ? 10 : 13)
    // Where there is no hover, a tap lifts a card in the view to see it whole.
    let frontCard: number | undefined = $state()
    function tapViewCard(event: MouseEvent, cardId: number) {
        if (event instanceof PointerEvent && event.pointerType === 'mouse') return
        frontCard = frontCard === cardId ? undefined : cardId
    }
    const uid = $props.id()
    const discardOpener = `gn-discard-${uid}`

    // A card that arrives here sent from nowhere else was taken from the discard pile when it
    // was there before the change shown, as Judgement takes them: it flies from the discard pile.
    // Otherwise it was drawn when the draw pile shrank in the change, for the same colour: it
    // flies from the draw pile. Noted before the cards arriving are laid down.
    let deck: HTMLButtonElement | undefined = $state()
    let pile: HTMLDivElement | undefined = $state()
    let deckSeen: { remaining: number; faction?: number } | undefined
    let drew = false
    let discardSeen: number[] = []
    let takenBack = new Set<number>()
    let handSeen: { faction?: number; key: string } = { key: '' }
    let tradedWith: number | undefined
    $effect.pre(() => {
        const now = { remaining: game.deck.remaining, faction: faction?.id }
        drew =
            deckSeen !== undefined &&
            now.faction === deckSeen.faction &&
            now.remaining < deckSeen.remaining
        deckSeen = now
        const left = new Set(discard)
        takenBack = new Set(discardSeen.filter((cardId) => !left.has(cardId)))
        discardSeen = [...discard]
        // Hands traded by Justice or the Hanged Man: the cards given go to the other colour's
        // player card, and those taken come from it.
        const last = session.actions.at(-1)
        const changed = handSeen.faction === now.faction && handSeen.key !== hand.join()
        tradedWith = undefined
        if (changed && isUsePower(last) && last.use.kind === UseKind.Trade) {
            const other = last.metadata?.tradedWith
            if (now.faction === last.factionId) tradedWith = other
            else if (other !== undefined && now.faction === other) tradedWith = last.factionId
        }
        handSeen = { faction: now.faction, key: hand.join() }
    })
    const partnerFan = () =>
        tradedWith === undefined ? undefined : session.cardFlights.factionFan(tradedWith)
    const fromPile = (cardId: number) => () =>
        partnerFan() ?? (takenBack.has(cardId) ? pile : drew ? deck : undefined)
    // How far round from upright each card of the hand leans, and how far it rises, in a fan:
    // the outer cards stand on the strip's foot and those between rise in an arc above them.
    const LEAN = 3.5
    const DROP = 2.2

    // The hand's places, in order. The card played from the hand keeps its place while it is out,
    // so it rises from where it was and the hand does not close up under it until it is spent.
    // Where each card sat is remembered, so the place stays open while its powers are used.
    const homes = session.handHomes.places
    const slots = $derived.by(() => {
        if (session.handHomes.of !== faction?.id) {
            homes.clear()
            session.handHomes.of = faction?.id
        }
        hand.forEach((cardId, index) => homes.set(cardId, index))
        const held = hand.map((cardId) => ({ cardId, out: false }))
        const out = session.playedFromHand
        if (out === undefined || game.turn?.factionId !== faction?.id) return held
        if (hand.includes(out)) return held
        // A card played before the hand was shown, as after a page load, has no place known:
        // it takes the middle of the fan, and keeps it while it is out.
        const home = homes.get(out) ?? Math.floor(held.length / 2)
        homes.set(out, home)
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

    // Hand cards offered for a use while the card played from the hand covers some of them, as
    // where the board leaves it no room to rise clear: it slides along the strip, over the piles
    // if need be, the hand parts round its place as far as the strip leaves room, and the
    // offered cards are drawn over it for anything still covered.
    const handOffering = $derived(lifted && acting && session.offeredHand.size > 0)
    let covers = $state(false)
    let parted = $state({ left: 0, right: 0 })
    let drawOver = $state(false)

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

    // The controls laid over the board, which a card in play must not cover either: the zoom
    // buttons, the view menu and the Star Wheel.
    function overBoard(): Element[] {
        const zoom = document.querySelector('button[aria-label="Zoom in"]')?.parentElement
        return [...(zoom ? [zoom] : []), ...document.querySelectorAll('.view-menu, .wheel')]
    }

    // What a card in play must stay below, on screen: the board's content and the controls over
    // it, and the foot of the area the board scrolls in, below which the board shows nothing.
    type Blockers = { boxes: DOMRect[]; clip: number }
    function blockers(): Blockers | undefined {
        const board = document.querySelector('svg.board')
        if (!board) return undefined
        const boxes = [...document.querySelectorAll(BOARD_CONTENT), ...overBoard()]
            .map((part) => part.getBoundingClientRect())
            .filter((box) => box.width > 0 && box.height > 0)
        let clip = Infinity
        for (let node = board.parentElement; node; node = node.parentElement) {
            const { overflowX, overflowY } = getComputedStyle(node)
            if ([overflowX, overflowY].some((value) => value !== 'visible')) {
                clip = node.getBoundingClientRect().bottom
                break
            }
        }
        return { boxes, clip }
    }

    // The lowest the board, or a control over it, shows anything between `left` and `right` on
    // screen; the board's content no lower than the foot of the area it scrolls in.
    function footBetween(found: Blockers | undefined, left: number, right: number): number {
        if (!found) return -Infinity
        let foot = -Infinity
        for (const box of found.boxes) {
            if (box.right > left && box.left < right) {
                foot = Math.max(foot, Math.min(box.bottom, found.clip))
            }
        }
        return foot
    }

    // How high above the strip's foot a card `height` tall, centred `centre` across the strip,
    // may stand, and how far it must shrink, to stay clear of the board.
    function roomAbove(
        centre: number,
        width: number,
        height: number,
        found: Blockers | undefined = blockers()
    ) {
        const strip = fit!.getBoundingClientRect()
        const middle = strip.left + centre
        const foot = footBetween(found, middle - width / 2, middle + width / 2)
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
        let centre = across < 2 * half ? across / 2 : Math.min(Math.max(from, half), across - half)
        const found = blockers()
        let { bottom, scale } = roomAbove(centre, width + 2 * spread, height, found)
        const offered = [...fit.querySelectorAll<HTMLElement>('.fan .slot[data-offered]')]
        const shownBottom = (y: number) => slot.offsetTop + slot.offsetHeight + y
        const yOf = (at: number) => fit!.clientHeight - at - (slot.offsetTop + slot.offsetHeight)
        // Whether the card in play, where it shows, lies over the cards of the fan offered,
        // decided as it would show unhelped, so moving it clear does not undo it.
        const shownHalf = (width * scale) / 2
        const strip = fit.getBoundingClientRect()
        const overlaps = offered.some((other) => {
            const face = (other.querySelector('.face') ?? other).getBoundingClientRect()
            const span = faceSpan(other)
            return (
                shownBottom(yOf(bottom)) > face.top - strip.top + 3 &&
                span.right > centre - shownHalf + 3 &&
                span.left < centre + shownHalf - 3
            )
        })
        if (!covers && overlaps) covers = true
        if (!handOffering && covers) covers = false
        let nextParted = { left: 0, right: 0 }
        let nextOver = false
        if (handOffering && covers) {
            const clear = clearOfOffered(from, shownHalf, slot, offered, (at) =>
                roomAbove(at, width + 2 * spread, height, found)
            )
            centre = clear.centre
            nextParted = { left: clear.left, right: clear.right }
            // Any corner left under it, as a leaning card reaches past what was measured, shows.
            nextOver = true
            ;({ bottom, scale } = roomAbove(centre, width + 2 * spread, height, found))
        }
        if (nextParted.left !== parted.left || nextParted.right !== parted.right) {
            parted = nextParted
        }
        if (nextOver !== drawOver) drawOver = nextOver
        const next = {
            cardId,
            x: centre - from,
            y: yOf(bottom),
            scale: (width / slot.offsetWidth) * scale
        }
        if (Object.entries(next).some(([key, value]) => lift[key as keyof typeof lift] !== value)) {
            lift = next
        }
    }

    // Where the card in play stands clear of the offered cards: slid along the strip, over the
    // piles if need be, and the hand parted round its place as far as the strip
    // leaves room, the cards right of it no further than the piles. Of every place along the
    // strip, the one leaving least of an offered card under it, then moving least, sliding
    // before parting, and not shrinking it to keep it off the board or the controls over it.
    // Offered cards are drawn over the card in play, for what is still covered.
    function clearOfOffered(
        from: number,
        half: number,
        slot: HTMLElement,
        offered: HTMLElement[],
        room: (centre: number) => { scale: number }
    ): { centre: number; left: number; right: number; over: boolean } {
        const across = fit!.clientWidth
        const placed = [...fit!.querySelectorAll<HTMLElement>('.fan .slot')]
        const at = placed.indexOf(slot)
        const leftOf = offered.filter((other) => placed.indexOf(other) < at)
        const rightOf = offered.filter((other) => placed.indexOf(other) > at)
        // The card in play's centre must be at least `need` (less the part left) and at most
        // `allow` (plus the part right) to clear them.
        const need = leftOf.length
            ? Math.max(...leftOf.map((other) => faceSpan(other).right)) + half + EDGE
            : -Infinity
        const allow = rightOf.length
            ? Math.min(...rightOf.map((other) => faceSpan(other).left)) - half - EDGE
            : Infinity
        const others = placed.filter((other) => other !== slot).map(faceSpan)
        const leftmost = Math.min(...others.map((span) => span.left))
        const rightmost = Math.max(...others.map((span) => span.right))
        const piles = fit!.querySelector<HTMLElement>('.piles')
        const stop = piles
            ? piles.getBoundingClientRect().left - fit!.getBoundingClientRect().left - EDGE
            : across - EDGE
        const leftRoom = Math.max(0, leftmost - EDGE)
        const rightRoom = Math.max(0, stop - rightmost)
        let best = { centre: from, left: 0, right: 0, over: false }
        let bestCost = Infinity
        const lowest = Math.min(half + EDGE, from)
        const highest = Math.max(across - half - EDGE, from)
        for (let centre = lowest; centre <= highest + 0.5; centre += 2) {
            const left = Math.min(leftRoom, Math.max(0, need - centre))
            const right = Math.min(rightRoom, Math.max(0, centre - allow))
            const covered = Math.max(0, need - left - centre) + Math.max(0, centre - allow - right)
            // Shrinking to stay below the board or its controls costs as much as covering.
            const shrunk = (1 - room(centre).scale) * slot.offsetHeight * 2
            const cost = (covered + shrunk) * 1000 + (left + right) * 1.5 + Math.abs(centre - from)
            if (cost < bestCost) {
                bestCost = cost
                best = { centre, left, right, over: covered > 1 }
            }
        }
        return best
    }

    // Where a card of the fan shows across the strip, as it leans and rises in its place: its
    // face's reach past its place, laid on the place, so the hand parting does not move it.
    function faceSpan(slot: HTMLElement): { left: number; right: number } {
        const face = slot.querySelector('.face') ?? slot
        const shown = face.getBoundingClientRect()
        const place = slot.getBoundingClientRect()
        return {
            left: slot.offsetLeft + shown.left - place.left,
            right: slot.offsetLeft + shown.right - place.left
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
            void handOffering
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

    // A tap on the strip away from its cards lets go, as a tap off the board does; a tap in the
    // discard pile's view is no tap off.
    function tapOff(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('button, .discard-view')) {
            return
        }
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
                in:receiveCard={{ key: cardId, from: fromPile(cardId) }}
                out:sendCard={{ key: cardId }}
            >
                <HandCard
                    {cardId}
                    plain={session.plainFaces}
                    pipNames={session.pipNames}
                    choosable={offeredInPlay(cardId)}
                    offered={offeredInPlay(cardId)}
                    onclick={() => session.tapDiscard(cardId)}
                />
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
                        {@const spread =
                            out || slots.findIndex((slot) => slot.out) < 0
                                ? 0
                                : index < slots.findIndex((slot) => slot.out)
                                  ? -parted.left
                                  : parted.right}
                        <div
                            class="slot"
                            class:out
                            class:over={drawOver && session.offeredHand.has(cardId)}
                            data-offered={!out && session.offeredHand.has(cardId) ? '' : undefined}
                            style:translate={spread === 0 ? undefined : `${spread}px 0`}
                            style:--tilt="{out ? splayOf(extras.length) : offset * LEAN}deg"
                            style:--drop="{out ? 0 : arcOf(offset)}px"
                            animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}
                        >
                            <div
                                class="lift"
                                style:transform={lift.cardId === cardId
                                    ? `translate(${lift.x}px, ${lift.y}px) scale(${lift.scale})`
                                    : undefined}
                                in:receiveCard={{ key: cardId, from: fromPile(cardId) }}
                                out:sendCard={{ key: cardId, to: partnerFan }}
                                {@attach out ? lifting(cardId) : undefined}
                                {@attach session.cardFlights.handCard(cardId)}
                            >
                                <HandCard
                                    {cardId}
                                    plain={session.plainFaces}
                                    pipNames={session.pipNames}
                                    choosable={out
                                        ? offeredInPlay(cardId)
                                        : acting && session.playableCards.has(cardId)}
                                    chosen={!out &&
                                        acting &&
                                        (session.picks.includes(cardId) ||
                                            session.pickedCard === cardId)}
                                    offered={out
                                        ? offeredInPlay(cardId)
                                        : acting && session.offeredHand.has(cardId)}
                                    dimmed={!out &&
                                        acting &&
                                        session.offeredHand.size > 0 &&
                                        !session.offeredHand.has(cardId)}
                                    liftable={session.cardsInPlay.length === 0 ||
                                        session.offeredHand.has(cardId)}
                                    letter={out || !acting ? undefined : session.cardLetter(cardId)}
                                    onclick={() =>
                                        out
                                            ? session.tapDiscard(cardId)
                                            : session.tapHandCard(cardId)}
                                />
                                {#if out}
                                    {#each extras as above, index (above)}
                                        <div
                                            class="above"
                                            style:--tilt="{splayOf(extras.length - 1 - index)}deg"
                                            in:receiveCard|global={{
                                                key: above,
                                                from: fromPile(above)
                                            }}
                                            out:sendCard|global={{ key: above }}
                                        >
                                            <HandCard
                                                cardId={above}
                                                plain={session.plainFaces}
                                                pipNames={session.pipNames}
                                                choosable={offeredInPlay(above)}
                                                offered={offeredInPlay(above)}
                                                onclick={() => session.tapDiscard(above)}
                                            />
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
                            pipNames={session.pipNames}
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
                            pipNames={session.pipNames}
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
                    style:background-image="url({cardBack})"
                    bind:this={deck}
                    {@attach session.cardFlights.drawPile}
                    aria-disabled={deckLabel === undefined}
                    aria-label={deckLabel ?? `Draw pile, ${game.deck.remaining} cards`}
                    onclick={() => session.tapDeck()}
                ></button>
                <span class="count" aria-hidden="true">{game.deck.remaining}</span>
                <span class="caption">Draw</span>
            </div>
            <div class="pile discard-pile" class:offering>
                <div
                    class="empty-pile"
                    bind:this={pile}
                    {@attach session.cardFlights.discardPile}
                ></div>
                {#each pileTop as cardId (cardId)}
                    <div
                        class="top"
                        in:receiveCard={{ key: cardId }}
                        out:sendCard={{ key: cardId }}
                    >
                        <HandCard {cardId} plain={session.plainFaces} pipNames={session.pipNames} />
                    </div>
                {/each}
                <!-- Over the pile's cards, which hold buttons of their own: a tap looks through it. -->
                <button
                    type="button"
                    id={discardOpener}
                    class="open-pile"
                    disabled={viewed.length === 0}
                    aria-label={offering
                        ? 'Choose a card from the discard pile'
                        : `Look through the discard pile, ${discard.length} cards`}
                ></button>
                <span class="count">{discard.length}</span>
                <span class="caption">Discards</span>
            </div>
        </div>
    </div>
    {#if viewed.length > 0}
        <Popover
            bind:isOpen={viewOpen}
            triggeredBy="#{discardOpener}"
            trigger="click"
            triggerDelay={0}
            placement="top-end"
            offset={10}
            arrow={false}
            class="discard-view"
            classes={{ content: 'p-0' }}
        >
            <div class="view-title">Discard pile · {viewed.length}</div>
            <div class="view-groups">
                {#each discardGroups as group (group.key)}
                    <section class="view-group" aria-label="{group.label} discarded">
                        <h3 class="group-label">
                            <svg viewBox="-13 -13 27 27" width="16" height="16" aria-hidden="true">
                                <PowerCoin kind={group.power} />
                            </svg>
                            {group.label}<span class="group-count">{group.cards.length}</span>
                        </h3>
                        {#each evenRows(group.cards, perRow) as row, index (index)}
                            <div class="view-row">
                                {#each row as cardId (cardId)}
                                    <div
                                        class="view-card"
                                        role="presentation"
                                        onclick={(event) => tapViewCard(event, cardId)}
                                    >
                                        <HandCard
                                            {cardId}
                                            plain={session.plainFaces}
                                            pipNames={session.pipNames}
                                            lifted={frontCard === cardId}
                                            choosable={offering &&
                                                session.offeredDiscards.has(cardId)}
                                            offered={offering &&
                                                session.offeredDiscards.has(cardId)}
                                            letter={offering
                                                ? session.cardLetter(cardId, true)
                                                : undefined}
                                            onclick={() => chooseFromView(cardId)}
                                        />
                                    </div>
                                {/each}
                            </div>
                        {/each}
                    </section>
                {/each}
            </div>
        </Popover>
    {/if}
</div>

<style>
    .fit {
        container-type: inline-size;
        position: relative;
    }

    .strip {
        /* Six cards fanned, half of each but the last covered, beside two piles a little smaller. */
        --gn-card-width: min(96px, calc((100cqi - 50px) / 5.8));
        --gn-pile-width: calc(var(--gn-card-width) * 0.78);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        gap: 6px;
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

    /* A card in play offered for a use takes taps, and is outlined but not raised: it is out
       already. */
    .out :global(.choosable .hit),
    .played :global(.choosable .hit) {
        pointer-events: auto;
    }

    .out :global(.offered .face),
    .played :global(.offered .face) {
        transform: translateY(var(--drop, 0px)) rotate(var(--tilt, 0deg));
    }

    /* A slot is translated only while the hand parts: any translate makes it a stacking
       context, which keeps its lifted face under the next card, and draws its tilted card
       blurred. A parted slot rises with its lifted face. */
    .fan .slot {
        transition: translate 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .fan .slot:not(.out, .over):has(:global(.liftable.lifted)) {
        z-index: 5;
    }

    @media (hover: hover) {
        .fan .slot:not(.out, .over):has(:global(.liftable .hit:hover)) {
            z-index: 5;
        }

        .fan .slot:not(.out, .over):has(:global(.offered.liftable .hit:hover)) {
            z-index: 21;
        }
    }

    /* Offered cards drawn over the card in play. */
    .slot.over {
        position: relative;
        z-index: 25;
    }

    .lift {
        position: relative;
        transform-origin: 50% 100%;
        transition:
            transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1),
            opacity 0.25s ease;
    }

    .out .lift {
        --gn-card-shadow: 0 8px 14px -1px rgb(0 0 0 / 0.55);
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
        --gn-card-width: min(170px, calc(min(96px, calc((100cqi - 50px) / 5.8)) * 1.75));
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
        --gn-card-shadow: 0 8px 14px -1px rgb(0 0 0 / 0.55);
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

    /* The rule sits nearer the draw pile than the piles are to each other, leaving the hand
       the room. */
    .piles {
        display: flex;
        gap: 10px;
        padding-left: 6px;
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
        /* Over the pile's tap area and its outline. */
        z-index: 8;
        pointer-events: none;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: 20px;
        height: 20px;
        /* Digits sit above the middle of their line, over room left for descenders. */
        padding: 1px 5px 0;
        border-radius: 10px;
        background: var(--gn-panel);
        box-shadow: inset 0 0 0 1px var(--gn-panel-edge);
        font-size: 12px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        color: var(--gn-ink);
        transition: transform 0.15s ease;
    }

    /* The draw pile's count rides with the pile as it rises. */
    .back.live + .count {
        transform: translateY(-6px);
    }

    .back,
    .empty-pile {
        width: var(--gn-card-width);
        aspect-ratio: 144 / 244;
        border-radius: 6px;
    }

    /* The deck's roses-and-lilies back; the count sits on its corner. */
    .back {
        padding: 0;
        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        background-position: center;
        background-size: cover;
        border: none;
        box-shadow: 0 3px 6px rgb(0 0 0 / 0.45);
    }

    .empty-pile {
        border: 1.5px dashed var(--gn-panel-rule);
    }

    .discard-pile {
        isolation: isolate;
    }

    .open-pile {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 7;
        width: var(--gn-card-width);
        aspect-ratio: 144 / 244;
        padding: 0;
        border: none;
        border-radius: 6px;
        background: none;
        cursor: pointer;
    }

    .open-pile:disabled {
        cursor: default;
    }

    .open-pile:focus-visible {
        outline: 2px solid white;
    }

    @media (hover: hover) {
        .open-pile:not(:disabled):hover {
            box-shadow: 0 0 0 2px var(--gn-gold);
        }
    }

    /* Holding cards a power may take: marked as an offered card is, and raised a little. */
    .discard-pile.offering {
        transform: translateY(-6px);
    }

    .offering .open-pile {
        outline: 2px solid var(--gn-mark);
        outline-offset: 2px;
        box-shadow: 0 0 14px 2px rgb(94 240 255 / 0.4);
    }

    /* Its own width wherever it is first placed: shrunk to the room beside the pile before
       it moves left, it would wrap tall, then grow back over the next frames as it moved. */
    .fit :global(.discard-view) {
        width: max-content;
        background: var(--gn-panel) !important;
        border: none !important;
        border-radius: 10px !important;
        box-shadow:
            inset 0 0 0 1px var(--gn-panel-edge),
            0 8px 22px rgb(0 0 0 / 0.45) !important;
        color: var(--gn-ink);
    }

    .view-title {
        display: flex;
        align-items: baseline;
        gap: 8px;
        padding: 9px 12px 0;
        font-size: 12px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--gn-ink-quiet);
    }

    /* A group to each suit, side by side while they fit, a long one in rows of thirteen at
       most (ten on a phone); the groups scroll when the pile is deep. A card lifts only a
       little, to stay inside the view. */
    .view-groups {
        --gn-card-width: 66px;
        --gn-lift-rise: -8%;
        --gn-lift-scale: 1.08;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 10px 18px;
        max-width: min(calc(100vw - 32px), calc(var(--gn-card-width) * (1 + 12 * 0.52) + 24px));
        max-height: min(56dvh, 480px);
        overflow-y: auto;
        padding: 8px 12px 12px;
        box-sizing: border-box;
    }

    .group-label {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0 0 5px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--gn-ink);
    }

    .group-count {
        font-weight: 400;
        color: var(--gn-ink-quiet);
    }

    /* Each card covers the right half of the one before, its coins still showing. */
    .view-row {
        display: flex;
        padding-top: 4px;
    }

    .view-card + .view-card {
        margin-left: calc(var(--gn-card-width) * -0.48);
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

        .back.live:hover + .count {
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
        .view-groups {
            --gn-card-width: 56px;
            max-width: min(calc(100vw - 32px), calc(var(--gn-card-width) * (1 + 9 * 0.52) + 24px));
        }

        .strip {
            --gn-card-width: min(84px, calc((100cqi - 24px) / 6));
            gap: 4px;
            padding: 8px 4px 4px;
        }

        .in-play {
            --gn-card-width: min(140px, calc(min(84px, calc((100cqi - 24px) / 6)) * 1.6));
        }

        .piles {
            gap: 6px;
            padding-left: 4px;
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
