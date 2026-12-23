<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { Color } from '@tabletop/common'
    import {
        pawnColor,
        type Edge,
        type Fence,
        type Pawn,
        type PawnId,
        type Square
    } from '@tabletop/fendo'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import {
        boardView,
        CELL,
        LABEL_SIZE,
        NARROW_LABEL_SIZE,
        pathOf,
        round,
        type BoardView
    } from '$lib/board/view.js'
    import { groovesPath, spotsPath, tileSidesOf, tilesPath } from '$lib/board/marks.js'
    import { BOARD_IMAGES } from '$lib/board/boardImages.js'
    import { LOOK_SHEET } from '$lib/board/pieceLooks.js'
    import { pawnLook, pawnShadowLook, stickLook, stickShadowLook } from '$lib/board/looks.js'
    import { decodeImage, isDecoded } from '$lib/board/decodedImages.svelte.js'
    import { BoardAnimator, fenceKey } from '$lib/animators/boardAnimator.svelte.js'
    import { lastTurn } from '$lib/history/lastTurn.js'
    import { layTable } from './tableView.js'
    import LookImage from './LookImage.svelte'

    const session = getGameSession()
    const animator = new BoardAnimator(session)

    const size = $derived(session.gameState.board.size)
    const view = $derived(boardView(size, session.flatBoard, session.quarterTurns))
    const boardImage = $derived(BOARD_IMAGES[`board-${size}${view.flat ? '-flat' : ''}`])
    const otherImage = $derived(BOARD_IMAGES[`board-${size}${view.flat ? '' : '-flat'}`])
    // The board on show and the pieces first, then the other view's picture at low priority.
    const loadLooks: Attachment = () => {
        void Promise.all([boardImage.url, LOOK_SHEET.url].map((url) => decodeImage(url))).then(() =>
            decodeImage(otherImage.url, 'low')
        )
    }
    const boardReady = $derived(isDecoded(boardImage.url) && isDecoded(LOOK_SHEET.url))
    const boardBox = $derived({
        x: view.middle.x + boardImage.x * CELL,
        y: view.middle.y + boardImage.y * CELL,
        width: boardImage.width * CELL,
        height: boardImage.height * CELL
    })

    // Every piece, far ones first so nearer ones stand in front; pawns on the move come last.
    type Piece = { kind: 'pawn'; pawn: Pawn } | { kind: 'fence'; fence: Fence }
    const pieces: (Piece & { depth: number })[] = $derived(
        [
            ...animator.pawns
                .filter((pawn) => !animator.moving.has(pawn.id))
                .map((pawn) => ({
                    kind: 'pawn' as const,
                    pawn,
                    depth: view.depthOf(view.centre(pawn.square))
                })),
            ...animator.fences.map((fence) => ({
                kind: 'fence' as const,
                fence,
                depth: view.depthOf(view.grooveCentre(fence.edge))
            }))
        ].toSorted((a, b) => a.depth - b.depth)
    )
    const moving = $derived(animator.pawns.filter((pawn) => animator.moving.has(pawn.id)))

    // Each closed area's tiles, in its owner's colour.
    const areaPaths = $derived.by(() => {
        const closed = session.gameState.board.areas().filter((area) => area.pawnIds.length === 1)
        const of = (color: Color) =>
            tilesPath(
                view,
                closed
                    .filter((area) => pawnColor(area.pawnIds[0]) === color)
                    .flatMap((area) => area.squares),
                0.01
            )
        return { white: of(Color.White), orange: of(Color.Orange) }
    })

    const recent = $derived(lastTurn(session.actions.slice(0, session.gameState.actionCount)))

    const choosableSquares = $derived(session.choosable.map((pawn) => pawn.square))
    const chosenSquare = $derived(session.chosen?.square ?? session.builder?.square)

    let hoveredSquare: Square | undefined = $state()
    let hoveredGroove: Edge | undefined = $state()
    const ghostPawn = $derived.by((): { square: Square; id: PawnId } | undefined => {
        if (hoveredSquare === undefined || session.updatingVisibleState) return undefined
        if (session.chosen && session.destinations.has(hoveredSquare)) {
            return { square: hoveredSquare, id: session.chosen.id }
        }
        if (session.reservePawn !== undefined && session.placements.has(hoveredSquare)) {
            return { square: hoveredSquare, id: session.reservePawn }
        }
        return undefined
    })
    const ghostGroove = $derived(
        hoveredGroove !== undefined &&
            session.grooves.has(hoveredGroove) &&
            !session.updatingVisibleState
            ? hoveredGroove
            : undefined
    )

    const clickable = $derived(
        new Set<Square>([...choosableSquares, ...session.destinations, ...session.placements])
    )

    function labelOf(square: Square): string {
        const name = view.geometry.squareName(square)
        if (session.destinations.has(square)) return `move to ${name}`
        if (session.placements.has(square)) return `place a pawn on ${name}`
        return `pawn on ${name}`
    }

    function onPointerEnter(event: PointerEvent, enter: () => void) {
        // A tap fires enter and leave round its click; only a real pointer hovers.
        if (event.pointerType === 'touch') return
        enter()
    }

    function chooseSquare(square: Square) {
        hoveredSquare = undefined
        void session.chooseSquare(square)
    }

    function chooseGroove(edge: Edge) {
        hoveredGroove = undefined
        void session.chooseGroove(edge)
    }

    function onKey(event: KeyboardEvent, choose: () => void) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            choose()
        }
    }

    // A tap on anything that cannot be chosen lets go of the chosen pawn; Undo lets go from the
    // keyboard.
    function onTapOff(event: MouseEvent) {
        if (
            event.target instanceof Element &&
            event.target.closest('[role="button"]:not([aria-disabled="true"])')
        ) {
            return
        }
        session.letGo()
    }

    function stickAt(view: BoardView, edge: Edge) {
        const at = view.grooveCentre(edge)
        return { at, across: view.isAcross(edge) }
    }
</script>

<!-- A pawn's shadow stays on the tiles as its body lifts off them. -->
{#snippet pawnPiece(pawn: Pawn, ghost: boolean)}
    {@const at = view.centre(pawn.square)}
    <g transform="translate({round(at.x)} {round(at.y)})" class={ghost ? 'ghost' : 'piece'}>
        <g {@attach ghost ? undefined : animator.pawn(pawn.id, 'piece')}>
            <g {@attach ghost ? undefined : animator.pawn(pawn.id, 'shadow')}>
                <LookImage look={pawnShadowLook(view.flat)} />
            </g>
            <g {@attach ghost ? undefined : animator.pawn(pawn.id, 'body')}>
                <LookImage look={pawnLook(pawnColor(pawn.id), view.flat)} />
            </g>
        </g>
    </g>
{/snippet}

{#snippet stickPiece(edge: Edge, ghost: boolean, key?: string)}
    {@const stick = stickAt(view, edge)}
    <g
        transform="translate({round(stick.at.x)} {round(stick.at.y)})"
        class={ghost ? 'ghost' : 'piece'}
    >
        <g {@attach key === undefined ? undefined : animator.fence(key, 'shadow')}>
            <LookImage look={stickShadowLook(stick.across, view.flat)} />
        </g>
        <g {@attach key === undefined ? undefined : animator.fence(key, 'body')}>
            <LookImage look={stickLook(stick.across, view.flat)} />
        </g>
    </g>
{/snippet}

<div class="tap-off" role="presentation" onclick={onTapOff}>
    <svg
        class="fendo-board"
        viewBox={view.viewBox}
        width={view.frame.width}
        height={view.frame.height}
        role="group"
        aria-label="Fendo board"
        {@attach animator.attach}
        {@attach loadLooks}
        {@attach layTable(() => view)}
    >
        {#if boardReady}
            <image
                href={boardImage.url}
                x={round(boardBox.x)}
                y={round(boardBox.y)}
                width={round(boardBox.width)}
                height={round(boardBox.height)}
                preserveAspectRatio="none"
                class="still"
                {@attach animator.drawn}
            ></image>

            {#if session.showAreas}
                <path d={areaPaths.white} class="area white"></path>
                <path d={areaPaths.orange} class="area orange"></path>
            {/if}
            {#if recent.from !== undefined}
                <!-- Where the pawn left is dashed; where it stopped, or a new one came in, is
                     solid. -->
                {#each tileSidesOf(view, recent.from, 0.03) as side, index (index)}
                    <path d={side} pathLength="9" class="recent edge"></path>
                {/each}
            {/if}
            {#if recent.to !== undefined}
                <path d={tilesPath(view, [recent.to], 0.03)} class="recent"></path>
            {/if}
            {#if recent.fence !== undefined}
                <path d={groovesPath(view, [recent.fence], 0.1, 0.5)} class="recent groove"></path>
            {/if}

            <!-- Choices lie on the tiles under the pieces: a ring round each pawn you may move,
                 a spot where the chosen one may go or a new pawn may be placed, a band along
                 each groove it may fence. -->
            {#each choosableSquares.filter((square) => square !== chosenSquare) as square (square)}
                {@const d = spotsPath(view, [square], 0.36)}
                <g class:unchosen={chosenSquare !== undefined}>
                    <path {d} class="mark band" {@attach animator.mark}></path>
                    <path {d} class="mark ring" {@attach animator.mark}></path>
                </g>
            {/each}
            {#if chosenSquare !== undefined}
                {@const d = spotsPath(view, [chosenSquare], 0.36)}
                <path {d} class="mark band chosen" {@attach animator.mark}></path>
                <path {d} class="mark ring chosen" {@attach animator.mark}></path>
            {/if}
            <path
                d={spotsPath(view, session.destinations, 0.11)}
                class="mark spot"
                {@attach animator.mark}
            ></path>
            {#if session.placements.size > 0}
                {@const d = spotsPath(view, session.placements, 0.15)}
                <path {d} class="mark band" {@attach animator.mark}></path>
                <path {d} class="mark ring" {@attach animator.mark}></path>
            {/if}
            <path
                d={groovesPath(view, session.grooves, 0.06, 0.4)}
                class="mark groove"
                {@attach animator.mark}
            ></path>

            {#each pieces as piece (piece.kind === 'pawn' ? `p${piece.pawn.id}` : fenceKey(piece.fence))}
                {#if piece.kind === 'pawn'}
                    {@render pawnPiece(piece.pawn, false)}
                {:else}
                    {@render stickPiece(piece.fence.edge, false, fenceKey(piece.fence))}
                {/if}
            {/each}

            {#if ghostGroove !== undefined}
                {@render stickPiece(ghostGroove, true)}
            {/if}
            {#if ghostPawn !== undefined}
                {@render pawnPiece(ghostPawn, true)}
            {/if}

            <!-- Pawns on the move, above every other piece until they stop. -->
            {#each moving as pawn (pawn.id)}
                {@render pawnPiece(pawn, false)}
            {/each}

            {#if session.showCoordinates}
                {#each view.labels as label (label.key)}
                    <!-- Two figures take a smaller size to stay inside the frame. -->
                    {@const narrow = label.text.length > 1}
                    <text
                        transform="translate({round(label.at.x)} {round(
                            label.at.y
                        )}) scale(1 {view.tilt})"
                        dy={(narrow ? NARROW_LABEL_SIZE : LABEL_SIZE) * 0.35}
                        class="coordinate-label"
                        class:narrow>{label.text}</text
                    >
                {/each}
            {/if}

            <g class="targets">
                {#each clickable as square (square)}
                    <path
                        d={pathOf(view.tileCorners(square, -0.08))}
                        class="target-area"
                        role="button"
                        tabindex="0"
                        aria-label={labelOf(square)}
                        onclick={() => chooseSquare(square)}
                        onkeydown={(event) => onKey(event, () => chooseSquare(square))}
                        onpointerenter={(event) =>
                            onPointerEnter(event, () => (hoveredSquare = square))}
                        onpointerleave={() => (hoveredSquare = undefined)}
                    ></path>
                {/each}
                <!-- Over the squares: a groove's band reaches onto the tiles either side. -->
                {#each session.grooves as edge (edge)}
                    <path
                        d={groovesPath(view, [edge], 0.2, 0.42)}
                        class="target-area"
                        role="button"
                        tabindex="0"
                        aria-label="fence {view.geometry.edgeName(edge)}"
                        onclick={() => chooseGroove(edge)}
                        onkeydown={(event) => onKey(event, () => chooseGroove(edge))}
                        onpointerenter={(event) =>
                            onPointerEnter(event, () => (hoveredGroove = edge))}
                        onpointerleave={() => (hoveredGroove = undefined)}
                    ></path>
                {/each}
            </g>
        {/if}
    </svg>
</div>

<style>
    .tap-off {
        display: contents;
    }

    .fendo-board {
        overflow: visible;
        user-select: none;
    }

    .still,
    .piece,
    .ghost,
    .area,
    .recent,
    .mark,
    .coordinate-label {
        pointer-events: none;
    }

    .ghost {
        opacity: 0.55;
    }

    .area {
        stroke-linejoin: round;
        stroke-width: 1;
    }

    .area.white {
        fill: #fffaf0;
        fill-opacity: 0.5;
        stroke: #fffaf0;
        stroke-opacity: 0.65;
    }

    .area.orange {
        fill: var(--fendo-orange);
        fill-opacity: 0.5;
        stroke: var(--fendo-orange);
        stroke-opacity: 0.65;
    }

    .recent {
        fill: var(--fendo-recent);
        fill-opacity: 0.22;
        stroke: var(--fendo-recent);
        stroke-opacity: 0.75;
        stroke-width: 1.2;
    }

    .recent.edge {
        fill: none;
        stroke-width: 1.6;
        stroke-dasharray: 1 1;
    }

    .recent.groove {
        fill-opacity: 0.45;
        stroke: none;
    }

    /* Choice marks: cyan over a dark band, so they read on the pale tiles and the dark grain. */
    .mark {
        fill: none;
        stroke: var(--fendo-mark);
    }

    .mark.band {
        stroke: rgb(0 0 0 / 0.8);
        stroke-width: 3.6;
    }

    .mark.ring {
        stroke-width: 1.6;
    }

    .mark.band.chosen {
        stroke-width: 4.8;
    }

    .mark.ring.chosen {
        stroke-width: 2.6;
    }

    .mark.spot {
        fill: var(--fendo-mark);
        stroke: rgb(0 0 0 / 0.8);
        stroke-width: 1.2;
        paint-order: stroke;
    }

    .mark.groove {
        fill: var(--fendo-mark);
        fill-opacity: 0.85;
        stroke: rgb(0 0 0 / 0.8);
        stroke-width: 1;
    }

    .unchosen {
        opacity: 0.4;
        transition: opacity 0.15s;
    }

    /* On the frame: dark ink, set on the alphabetic baseline with a dy in user units, as WebKit
       misplaces a central baseline under the board's zoom. */
    .coordinate-label {
        fill: #3b2616;
        fill-opacity: 0.7;
        font-family: var(--fendo-display);
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.5px;
        text-anchor: middle;
    }

    .coordinate-label.narrow {
        font-size: 11px;
        letter-spacing: 0;
    }

    .target-area {
        fill: transparent;
        cursor: pointer;
        outline: none;
    }

    .target-area:focus-visible {
        stroke: var(--fendo-mark);
        stroke-width: 2;
    }
</style>
