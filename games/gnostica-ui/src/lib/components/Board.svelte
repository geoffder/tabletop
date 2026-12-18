<script lang="ts">
    import {
        pieceSize,
        type Pyramid as PyramidPiece,
        type Space,
        SpaceKind,
        spacesInPlay
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { cardFootprint, planCentre, tableFacing } from '$lib/board/geometry.js'
    import { onTable } from '$lib/board/view.js'
    import { PYRAMID_BASE, PYRAMID_HEIGHT } from '$lib/board/pyramid.js'
    import {
        cardBox,
        type PlacedPiece,
        placePieces,
        screenCentre,
        spaceKey
    } from '$lib/board/placement.js'
    import { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import { COIN_RADIUS, coinSlots, coinSpots } from '$lib/board/coins.js'
    import { pieceMark } from '$lib/board/marks.js'
    import CardDrawing from './CardDrawing.svelte'
    import PowerCoin from './PowerCoin.svelte'
    import Pyramid from './Pyramid.svelte'
    import FacingPicker from './FacingPicker.svelte'
    import { MediaQuery } from 'svelte/reactivity'
    import { prefersReducedMotion } from 'svelte/motion'
    import { untrack } from 'svelte'
    import { gsap } from 'gsap'
    import type { Attachment } from 'svelte/attachments'
    import { TEMPO } from '$lib/animators/tempo.js'

    const session = getGameSession()
    const animator = new BoardAnimator(session)
    const view = $derived(session.view)
    const layout = $derived(session.layout)
    // While a move plays the board draws the state it leads to, its pieces sliding into place.
    const shown = $derived(animator.shown ?? session.gameState)
    // Choices are marked only on the state at rest, and not while a card in play is swapped for
    // another, between the two.
    const marking = $derived(
        animator.shown === undefined && !session.updatingVisibleState && !session.swapping
    )

    const spaces = $derived.by(() => {
        const inPlay = spacesInPlay(shown)
        const known = new Set(inPlay.map(spaceKey))
        return [...inPlay, ...session.markedSpaces.filter((space) => !known.has(spaceKey(space)))]
    })
    const wastelands = $derived(
        spaces.filter((space) => shown.board.kindOf(space) === SpaceKind.Wasteland)
    )
    const pieces = $derived(placePieces(shown, layout, view))
    const cards = $derived(shown.board.territories.toSorted((a, b) => a.y - b.y || a.x - b.x))

    function centreOf(space: Space) {
        return screenCentre(layout, view, space)
    }

    // On the upright card, before it is turned to lie on the table.
    function coinsOf(territory: { cardId: number } & Space) {
        return coinSpots(cardBox(layout, territory), coinSlots(territory.cardId).length)
    }

    // The board is fitted to its cards, to the wasteland its pyramids stand on, and to the
    // spaces and facing picker a choice in hand needs seen. Other wasteland only peeks in at the
    // edges, PEEK past the margin, so it does not shrink the board; the svg draws past its
    // bounds, so the rest shows where the view has room. The peek is about fifteen pixels on a
    // phone; with a mouse it is wider, as a scrollbar beside the board may lie over a thin one
    // and take the pointer.
    const MARGIN = 10
    const mouse = new MediaQuery('(pointer: fine)')
    const PEEK = $derived(mouse.current ? 45 : 30)
    // How far the facing picker's buttons reach from its centre, in the board's units, and the
    // smallest a button is drawn on screen: where the board is drawn small, as on a phone, the
    // picker grows to keep its buttons big enough to tap.
    const PICKER_BUTTON = 25
    const SMALLEST_PICKER_BUTTON = 28
    const pickerReach = $derived(layout.pitch * 0.36)
    let unitsPerPx = $state(1)
    function measureUnit(svg: SVGSVGElement) {
        let frame = requestAnimationFrame(function measure() {
            const shown = svg.getBoundingClientRect().width
            const drawn = svg.viewBox.baseVal.width
            if (shown > 0 && drawn > 0) {
                const next = drawn / shown
                if (Math.abs(next - unitsPerPx) > unitsPerPx * 0.005) unitsPerPx = next
            }
            frame = requestAnimationFrame(measure)
        })
        return () => cancelAnimationFrame(frame)
    }
    function growthAt(unitsPerPixel: number): number {
        return Math.max(1, (SMALLEST_PICKER_BUTTON * unitsPerPixel) / (2 * PICKER_BUTTON))
    }
    const pickerGrowth = $derived(growthAt(unitsPerPx))
    // A pyramid turned where it stands has the picker round it; one still to arrive, round its space.
    function pickerCentre(facing: { pieceId?: number; space: Space }) {
        const standing = pieces.find(
            ({ pyramid }) =>
                pyramid.id === facing.pieceId && spaceKey(pyramid) === spaceKey(facing.space)
        )
        return standing?.at ?? centreOf(facing.space)
    }
    type Box = { left: number; right: number; top: number; bottom: number }
    function boxOf(space: Space): Box {
        const centre = planCentre(layout, space)
        const { across, deep } = cardFootprint(layout, space)
        return {
            left: centre.x - across / 2,
            right: centre.x + across / 2,
            top: onTable(view, centre.x, centre.y + deep / 2).y,
            bottom: onTable(view, centre.x, centre.y - deep / 2).y
        }
    }
    // The size of the view the board is fitted into.
    let viewSize: { width: number; height: number } | undefined = $state()
    function watchView(svg: SVGSVGElement) {
        const surface = svg.closest('.scaling-surface')
        if (!surface) return
        const observer = new ResizeObserver(([entry]) => {
            if (entry)
                viewSize = { width: entry.contentRect.width, height: entry.contentRect.height }
        })
        observer.observe(surface)
        return () => observer.disconnect()
    }

    const bounds = $derived.by(() => {
        const occupied = new Set(pieces.map(({ pyramid }) => spaceKey(pyramid)))
        const needed = new Set(marking ? session.markedSpaces.map((space) => spaceKey(space)) : [])
        const held = spaces.filter(
            (space) =>
                shown.board.kindOf(space) !== SpaceKind.Wasteland ||
                occupied.has(spaceKey(space)) ||
                needed.has(spaceKey(space))
        )
        const core = (held.length > 0 ? held : spaces).map(boxOf)
        const picking = marking ? session.facingFor : undefined
        let fitted = enclosing(core)
        if (picking) {
            for (let pass = 0; pass < 2; pass++) {
                const box = pickerBox(picking, growthAt(1 / fitScale(fitted)))
                fitted = enclosing([...core, box])
            }
        }
        const reach = { ...fitted }
        for (const space of spaces) {
            const box = boxOf(space)
            reach.left = Math.min(reach.left, Math.max(box.left, fitted.left - PEEK))
            reach.right = Math.max(reach.right, Math.min(box.right, fitted.right + PEEK))
            reach.top = Math.min(reach.top, Math.max(box.top, fitted.top - PEEK))
            reach.bottom = Math.max(reach.bottom, Math.min(box.bottom, fitted.bottom + PEEK))
        }
        // Room above for the pyramids standing tallest on the far cards.
        for (const piece of pieces) {
            const height = PYRAMID_HEIGHT[pieceSize(piece.pyramid.id)] * layout.pieceScale
            reach.top = Math.min(reach.top, piece.at.y - height * view.rise - 8)
        }
        // The view lays the board out from its top, so the wasteland above is cut off while the
        // rest shows below. Where the width limits the fit, the height left over takes in the
        // wasteland above, up to all of it, without drawing the board any smaller.
        const width = reach.right - reach.left + 2 * MARGIN
        const height = reach.bottom - reach.top + 2 * MARGIN
        if (viewSize && viewSize.width > 0 && viewSize.height > 0) {
            const scale = Math.min(viewSize.width / width, viewSize.height / height)
            const spare = viewSize.height / scale - height - 1
            const highest = Math.min(...spaces.map((space) => boxOf(space).top))
            reach.top -= Math.max(0, Math.min(spare, reach.top - highest))
        }
        return {
            x: reach.left - MARGIN,
            y: reach.top - MARGIN,
            width: reach.right - reach.left + 2 * MARGIN,
            height: reach.bottom - reach.top + 2 * MARGIN
        }
    })

    // The board eases to a new fit rather than jumping to it: at the pace of the move that grew
    // or shrank it, quickly as History steps or Undo takes it back, over a moment when a choice
    // marks spaces further out, and at once when the view is resized, the board's look changes or
    // the table is shown as it is. The svg's size and viewBox are written here, so the frames
    // between go straight to it.
    const SETTLE = 0.32 * TEMPO
    const fit: Attachment<SVGSVGElement> = (svg) => {
        const drawn = { ...untrack(() => bounds) }
        const write = () => {
            svg.setAttribute('viewBox', `${drawn.x} ${drawn.y} ${drawn.width} ${drawn.height}`)
            svg.setAttribute('width', String(drawn.width))
            svg.setAttribute('height', String(drawn.height))
        }
        write()
        let seen = untrack(() => ({ shown, layout, view, viewSize }))
        let tween: gsap.core.Tween | undefined
        $effect(() => {
            const target = bounds
            const now = { shown, layout, view, viewSize }
            untrack(() => {
                const time =
                    prefersReducedMotion.current ||
                    now.layout !== seen.layout ||
                    now.view !== seen.view ||
                    now.viewSize !== seen.viewSize
                        ? 0
                        : now.shown !== seen.shown
                          ? animator.fitTime
                          : SETTLE
                seen = now
                tween?.kill()
                tween = undefined
                if (time === 0) {
                    Object.assign(drawn, target)
                    write()
                } else {
                    tween = gsap.to(drawn, {
                        ...target,
                        duration: time,
                        ease: 'power2.inOut',
                        onUpdate: write
                    })
                }
            })
        })
        return () => tween?.kill()
    }

    function enclosing(boxes: Box[]): Box {
        return {
            left: Math.min(...boxes.map((box) => box.left)),
            right: Math.max(...boxes.map((box) => box.right)),
            top: Math.min(...boxes.map((box) => box.top)),
            bottom: Math.max(...boxes.map((box) => box.bottom))
        }
    }

    // The scale the view would rest the board at, fitted round the box.
    function fitScale(box: Box): number {
        if (!viewSize || viewSize.width <= 0 || viewSize.height <= 0) return 1
        return Math.min(
            viewSize.width / (box.right - box.left + 2 * (MARGIN + PEEK)),
            viewSize.height / (box.bottom - box.top + 2 * (MARGIN + PEEK))
        )
    }

    // Everything the facing picker draws: its halo, arrows and tick.
    function pickerBox(facing: { pieceId?: number; space: Space }, growth: number): Box {
        const centre = pickerCentre(facing)
        const reach = pickerReach * growth
        const button = PICKER_BUTTON * growth
        const across = Math.max(reach * 1.45, reach + button)
        const deep = Math.max(
            reach * 1.45 * view.tilt,
            reach * view.tilt + button,
            reach * 1.05 * view.tilt + button
        )
        return {
            left: centre.x - across,
            right: centre.x + across,
            top: centre.y - deep,
            bottom: centre.y + deep
        }
    }

    function isTargetSpace(space: Space): boolean {
        return marking && session.spaceTargets.has(spaceKey(space))
    }

    // A mark on the table round a pyramid's footprint, as Homeworlds draws them: a rounded
    // triangle round a lying pyramid, a rounded square round a standing one.
    const MARK_MARGIN = 6
    // A chosen pyramid that may also be tapped as a target keeps its chosen mark and gains a
    // target mark outside it, this much further out.
    const OUTER_MARK = 6
    function markPoints(piece: PlacedPiece, margin = MARK_MARGIN): string | undefined {
        return pieceMark(pieceSize(piece.pyramid.id), piece.pose, layout.pieceScale, margin)
            ?.map((point) => {
                const seen = onTable(view, point.x, point.y)
                return `${seen.x},${seen.y}`
            })
            .join(' ')
    }

    function baseRing(pyramid: PyramidPiece) {
        const reach = PYRAMID_BASE[pieceSize(pyramid.id)] * 0.95 * layout.pieceScale
        return { rx: reach, ry: reach * view.tilt }
    }
</script>

<!-- A tap here on nothing choosable is caught by the table round the board, which lets go. -->
<div class="tap-off" {@attach animator.attach}>
    <svg
        class="board"
        {@attach watchView}
        {@attach fit}
        {@attach marking && session.facingFor ? measureUnit : undefined}
    >
        <!-- Wasteland: the empty spaces beside a territory, faintly marked on the cloth. -->
        {#each wastelands as space (spaceKey(space))}
            {@const centre = centreOf(space)}
            {@const box = cardBox(layout, space)}
            <g transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})">
                <rect
                    class="wasteland"
                    x={-box.width / 2}
                    y={-box.height / 2}
                    width={box.width}
                    height={box.height}
                    rx="8"
                ></rect>
            </g>
        {/each}

        {#each cards as territory (territory.cardId)}
            {@const centre = centreOf(territory)}
            {@const box = cardBox(layout, territory)}
            <g transform="translate({centre.x} {centre.y})">
                <g {@attach animator.card(territory.cardId)}>
                    <g transform="scale(1 {view.tilt}) rotate({box.turn})">
                        <rect
                            class="card-shadow"
                            x={-box.width / 2 + 4}
                            y={-box.height / 2 + 6}
                            width={box.width}
                            height={box.height}
                            rx="10"
                        ></rect>
                        <CardDrawing
                            cardId={territory.cardId}
                            width={box.width}
                            height={box.height}
                            plain={session.plainFaces}
                            pipNames={session.pipNames}
                            coins={coinsOf(territory)}
                        />
                    </g>
                </g>
            </g>
        {/each}

        {#each animator.leavingCards as leaving (leaving.territory.cardId)}
            {@const box = cardBox(layout, leaving.territory)}
            <g transform="translate({leaving.at.x} {leaving.at.y})">
                <g {@attach animator.leavingCard(leaving.territory.cardId)}>
                    <g transform="scale(1 {view.tilt}) rotate({box.turn})">
                        <rect
                            class="card-shadow"
                            x={-box.width / 2 + 4}
                            y={-box.height / 2 + 6}
                            width={box.width}
                            height={box.height}
                            rx="10"
                        ></rect>
                        <CardDrawing
                            cardId={leaving.territory.cardId}
                            width={box.width}
                            height={box.height}
                            plain={session.plainFaces}
                            pipNames={session.pipNames}
                            coins={coinsOf(leaving.territory)}
                        />
                    </g>
                </g>
            </g>
        {/each}

        {#each animator.arrivingCards as arriving (arriving.territory.cardId)}
            {@const box = cardBox(layout, arriving.territory)}
            <g transform="translate({arriving.at.x} {arriving.at.y})">
                <g {@attach animator.arrivingCard(arriving.territory.cardId)}>
                    <g transform="scale(1 {view.tilt}) rotate({box.turn})">
                        <rect
                            class="card-shadow"
                            x={-box.width / 2 + 4}
                            y={-box.height / 2 + 6}
                            width={box.width}
                            height={box.height}
                            rx="10"
                        ></rect>
                        <CardDrawing
                            cardId={arriving.territory.cardId}
                            width={box.width}
                            height={box.height}
                            plain={session.plainFaces}
                            pipNames={session.pipNames}
                            coins={coinsOf(arriving.territory)}
                        />
                    </g>
                </g>
            </g>
        {/each}

        <!-- Every space in play takes taps; targets are marked. -->
        {#each spaces as space (spaceKey(space))}
            {@const centre = centreOf(space)}
            {@const box = cardBox(layout, space)}
            {@const target = isTargetSpace(space)}
            {@const chosen = marking && session.selectedSpace === spaceKey(space)}
            <g transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})">
                {#if target || chosen}
                    <rect
                        class="space-mark-band"
                        x={-box.width / 2 - 3}
                        y={-box.height / 2 - 3}
                        width={box.width + 6}
                        height={box.height + 6}
                        rx="11"
                    ></rect>
                    <rect
                        class="space-mark"
                        class:chosen
                        x={-box.width / 2 - 3}
                        y={-box.height / 2 - 3}
                        width={box.width + 6}
                        height={box.height + 6}
                        rx="11"
                    ></rect>
                {/if}
                <rect
                    class="space-hit"
                    role="button"
                    tabindex={target ? 0 : -1}
                    aria-disabled={!target}
                    aria-label="Space {space.x}, {space.y}"
                    x={-box.width / 2}
                    y={-box.height / 2}
                    width={box.width}
                    height={box.height}
                    onclick={() => session.tapSpace(space)}
                    onkeydown={(event) => {
                        if (event.key === 'Enter') session.tapSpace(space)
                    }}
                ></rect>
            </g>
        {/each}

        {#each pieces as piece (piece.pyramid.id)}
            {@const ring = baseRing(piece.pyramid)}
            {@const target = marking && session.pieceTargets.has(piece.pyramid.id)}
            {@const chosen =
                marking &&
                (session.selectedPiece === piece.pyramid.id ||
                    session.markedMinion === piece.pyramid.id)}
            <g transform="translate({piece.at.x} {piece.at.y})">
                {#if target || chosen}
                    {@const mark = markPoints(piece)}
                    {@const outer =
                        target && chosen ? markPoints(piece, MARK_MARGIN + OUTER_MARK) : undefined}
                    {#if outer}
                        <polygon class="piece-mark-band" points={outer}></polygon>
                        <polygon class="piece-mark" points={outer}></polygon>
                    {/if}
                    {#if mark}
                        <polygon class="piece-mark-band" points={mark}></polygon>
                        <polygon class="piece-mark" class:chosen points={mark}></polygon>
                    {/if}
                {/if}
                <g {@attach animator.piece(piece.pyramid.id)}>
                    <g transform="scale({layout.pieceScale})">
                        <Pyramid
                            color={piece.color}
                            size={pieceSize(piece.pyramid.id)}
                            pose={animator.turning.get(piece.pyramid.id) ?? piece.pose}
                            {view}
                            bitmap
                        />
                    </g>
                </g>
                <ellipse
                    class="piece-hit"
                    role="button"
                    tabindex={target ? 0 : -1}
                    aria-disabled={!target}
                    aria-label="Pyramid {piece.pyramid.id}"
                    cy={-PYRAMID_HEIGHT[pieceSize(piece.pyramid.id)] *
                        layout.pieceScale *
                        view.rise *
                        0.3}
                    rx={ring.rx * 0.7}
                    ry={ring.rx * 0.85}
                    onclick={() => session.tapPiece(piece.pyramid.id)}
                    onkeydown={(event) => {
                        if (event.key === 'Enter') session.tapPiece(piece.pyramid.id)
                    }}
                ></ellipse>
            </g>
        {/each}

        {#each animator.leavingPieces as leaving (leaving.pyramid.id)}
            <g transform="translate({leaving.at.x} {leaving.at.y})">
                <g {@attach animator.leavingPiece(leaving.pyramid.id)}>
                    <g transform="scale({layout.pieceScale})">
                        <Pyramid
                            color={leaving.color}
                            size={pieceSize(leaving.pyramid.id)}
                            pose={leaving.pose}
                            {view}
                            bitmap
                        />
                    </g>
                </g>
            </g>
        {/each}

        <!-- What each card does, over any pyramid on the card in front that rises across it. -->
        {#if marking}
            <g class="coins-over">
                {#each cards as territory (territory.cardId)}
                    {@const centre = centreOf(territory)}
                    {@const box = cardBox(layout, territory)}
                    {@const spots = coinsOf(territory)}
                    <g
                        transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})"
                    >
                        {#each coinSlots(territory.cardId) as kind, index (index)}
                            {@const at = spots[index]}
                            {#if at}
                                <PowerCoin {kind} x={at.x} y={at.y} r={COIN_RADIUS} />
                            {/if}
                        {/each}
                    </g>
                {/each}
            </g>
        {/if}

        {#if marking && session.facingFor}
            <FacingPicker
                at={pickerCentre(session.facingFor)}
                tilt={view.tilt}
                reach={pickerReach * pickerGrowth}
                grow={pickerGrowth}
                choices={session.facingChoices}
                optional={session.facingOptional}
                toTable={(facing) => tableFacing(layout, facing)}
                onchoose={(facing) => session.chooseFacing(facing)}
            />
        {/if}
    </svg>
</div>

<style>
    .tap-off {
        display: contents;
    }

    .coins-over {
        pointer-events: none;
    }

    .board {
        overflow: visible;
    }

    .wasteland {
        fill: rgb(239 230 208 / 0.035);
        stroke: rgb(239 230 208 / 0.22);
        stroke-width: 2;
        stroke-dasharray: 10 8;
    }

    .card-shadow {
        fill: rgb(5 0 15 / 0.45);
    }

    .space-hit {
        fill: transparent;
        outline: none;
    }

    .space-hit[aria-disabled='false'] {
        cursor: pointer;
    }

    .space-mark-band {
        fill: none;
        stroke: rgb(0 0 0 / 0.8);
        stroke-width: 7;
    }

    .space-mark {
        fill: rgb(94 240 255 / 0.08);
        stroke: var(--gn-mark);
        stroke-width: 3.2;
    }

    .space-mark.chosen {
        stroke: var(--gn-target);
        fill: rgb(255 182 72 / 0.1);
    }

    .piece-mark-band {
        fill: none;
        stroke: rgb(0 0 0 / 0.8);
        stroke-width: 6;
    }

    .piece-mark {
        fill: rgb(94 240 255 / 0.12);
        stroke: var(--gn-mark);
        stroke-width: 2.6;
    }

    .piece-mark.chosen {
        stroke: var(--gn-target);
        fill: rgb(255 182 72 / 0.14);
    }

    .piece-hit {
        fill: transparent;
        pointer-events: none;
        outline: none;
    }

    .piece-hit[aria-disabled='false'] {
        pointer-events: all;
        cursor: pointer;
    }

    .space-hit:focus-visible,
    .piece-hit:focus-visible {
        stroke: white;
        stroke-width: 3;
    }
</style>
