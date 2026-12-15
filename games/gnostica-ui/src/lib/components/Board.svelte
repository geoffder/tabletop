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
    import { COIN_RADIUS, coinSlots, coinSpotsOnCard } from '$lib/board/coins.js'
    import { pieceMark } from '$lib/board/marks.js'
    import CardDrawing from './CardDrawing.svelte'
    import PowerCoin from './PowerCoin.svelte'
    import Pyramid from './Pyramid.svelte'
    import FacingPicker from './FacingPicker.svelte'

    const session = getGameSession()
    const animator = new BoardAnimator(session)
    const view = $derived(session.view)
    const layout = $derived(session.layout)
    // While a move plays the board draws the state it leads to, its pieces sliding into place.
    const state = $derived(animator.shown ?? session.gameState)
    // Choices are marked only on the state at rest.
    const marking = $derived(animator.shown === undefined && !session.updatingVisibleState)

    const spaces = $derived.by(() => {
        const inPlay = spacesInPlay(state)
        const known = new Set(inPlay.map(spaceKey))
        return [...inPlay, ...session.markedSpaces.filter((space) => !known.has(spaceKey(space)))]
    })
    const wastelands = $derived(
        spaces.filter((space) => state.board.kindOf(space) === SpaceKind.Wasteland)
    )
    const pieces = $derived(placePieces(state, layout, view))
    const cards = $derived(state.board.territories.toSorted((a, b) => a.y - b.y || a.x - b.x))

    function centreOf(space: Space) {
        return screenCentre(layout, view, space)
    }

    function coinsOf(territory: { cardId: number } & Space) {
        const box = cardBox(layout, territory)
        return coinSpotsOnCard(layout, territory, coinSlots(territory.cardId).length, box.turn)
    }

    const MARGIN = 24
    const bounds = $derived.by(() => {
        const tallest = PYRAMID_HEIGHT[3] * layout.pieceScale * view.rise + 20
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        for (const space of spaces) {
            const centre = planCentre(layout, space)
            const { across, deep } = cardFootprint(layout, space)
            const near = onTable(view, centre.x, centre.y - deep / 2)
            const far = onTable(view, centre.x, centre.y + deep / 2)
            minX = Math.min(minX, centre.x - across / 2)
            maxX = Math.max(maxX, centre.x + across / 2)
            minY = Math.min(minY, far.y - tallest)
            maxY = Math.max(maxY, near.y)
        }
        return {
            x: minX - MARGIN,
            y: minY - MARGIN,
            width: maxX - minX + 2 * MARGIN,
            height: maxY - minY + 2 * MARGIN
        }
    })

    function isTargetSpace(space: Space): boolean {
        return marking && session.spaceTargets.has(spaceKey(space))
    }

    // A mark on the table round a pyramid's footprint, as Homeworlds draws them: a rounded
    // triangle round a lying pyramid, a rounded square round a standing one.
    const MARK_MARGIN = 6
    function markPoints(piece: PlacedPiece): string | undefined {
        return pieceMark(pieceSize(piece.pyramid.id), piece.pose, layout.pieceScale, MARK_MARGIN)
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

    // A tap on nothing choosable lets go of what is chosen; Undo does the same from the keyboard.
    function tapOff(event: MouseEvent) {
        if (
            event.target instanceof Element &&
            event.target.closest('[role="button"]:not([aria-disabled="true"])')
        ) {
            return
        }
        session.letGo()
    }
</script>

<div class="tap-off" role="presentation" onclick={tapOff} {@attach animator.attach}>
    <svg
        class="board"
        viewBox="{bounds.x} {bounds.y} {bounds.width} {bounds.height}"
        width={bounds.width}
        height={bounds.height}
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
                        <CardDrawing
                            cardId={leaving.territory.cardId}
                            width={box.width}
                            height={box.height}
                            plain={session.plainFaces}
                            coins={coinsOf(leaving.territory)}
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
                at={centreOf(session.facingFor.space)}
                tilt={view.tilt}
                reach={layout.pitch * 0.36}
                choices={session.facingChoices}
                optional={!session.facingFor.required}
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
