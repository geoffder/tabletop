<script lang="ts">
    import { FACINGS, type Space, SpaceKind } from '@tabletop/card-territory'
    import {
        asPyramidColor,
        cardBox,
        cardFootprint,
        FacingPicker,
        nameZone,
        placeOnBoard,
        planCentre,
        Pyramid,
        screenCentre,
        tableFacing
    } from '@tabletop/card-territory-ui'
    import { isFaceDown, STOCK, type Territory } from '@tabletop/zarcana'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { pieceKey, spaceKey } from '$lib/model/useChoices.js'
    import { cardSummary } from '$lib/model/names.js'
    import ZarcanaCard from './ZarcanaCard.svelte'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const view = $derived(session.view)
    const layout = $derived(session.layout)

    const territories = $derived(state.board.territories.toSorted((a, b) => a.y - b.y || a.x - b.x))
    const wastelands = $derived(state.board.wastelands())

    // The board's pyramids where they stand, as the player would turn their own.
    const pyramids = $derived(
        state.board.pyramids.map((pyramid) => ({
            ...pyramid,
            facing: session.reorienting
                ? session.facingOf(pyramid.id, pyramid.facing)
                : pyramid.facing
        }))
    )
    const pieces = $derived(
        placeOnBoard(
            pyramids,
            {
                colorOf: (pieceId) => asPyramidColor(state.faction(STOCK.factionOf(pieceId)).color),
                sizeOf: (pieceId) => STOCK.sizeOf(pieceId),
                keepOffOn: (space, card) =>
                    state.board.kindOf(space) === SpaceKind.Territory
                        ? { spare: nameZone(card) }
                        : undefined
            },
            layout,
            view,
            { memory: session.layouts, learn: true }
        )
    )

    // The card shown on top of a space: face up, or face down, which its builder sees through.
    function topCard(territory: Territory): { cardId?: number; faceDown: boolean } {
        const top = territory.layers.at(-1)
        if (top === undefined) return { faceDown: false }
        if (!isFaceDown(top)) return { cardId: top, faceDown: false }
        const hidden = state.hiddenCards.find((card) => card.id === top.hiddenId)
        return { cardId: hidden?.cardId, faceDown: true }
    }

    function boxOf(space: Space) {
        const centre = planCentre(layout, space)
        const { across, deep } = cardFootprint(layout, space)
        return {
            left: centre.x - across / 2,
            right: centre.x + across / 2,
            top: -(centre.y + deep / 2) * view.tilt,
            bottom: -(centre.y - deep / 2) * view.tilt
        }
    }

    // The board is fitted to its cards, the wasteland its pyramids stand on and the spaces a
    // choice marks; other wasteland peeks in past the edges, as the svg draws past its bounds.
    const MARGIN = 24
    // Room above the far cards for the pyramids standing on them.
    const HEADROOM = 70
    const fit = $derived.by(() => {
        const held = [
            ...territories,
            ...wastelands.filter(
                (space) =>
                    state.board.countAt(space) > 0 || session.spaceTargets.has(spaceKey(space))
            )
        ].map(boxOf)
        if (held.length === 0) return { x: -200, y: -200, width: 400, height: 400 }
        const left = Math.min(...held.map((box) => box.left)) - MARGIN
        const right = Math.max(...held.map((box) => box.right)) + MARGIN
        const top = Math.min(...held.map((box) => box.top)) - MARGIN - HEADROOM
        const bottom = Math.max(...held.map((box) => box.bottom)) + MARGIN
        return { x: left, y: top, width: right - left, height: bottom - top }
    })

    const turned = $derived(
        session.turnedPiece === undefined
            ? undefined
            : pieces.find((piece) => piece.pyramid.id === session.turnedPiece)
    )
</script>

<svg
    class="board"
    viewBox="{fit.x} {fit.y} {fit.width} {fit.height}"
    width={fit.width}
    height={fit.height}
    role="presentation"
>
    {#each wastelands as space (spaceKey(space))}
        {@const centre = screenCentre(layout, view, space)}
        {@const box = cardBox(layout, space)}
        <g transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})">
            <rect
                class="wasteland"
                class:target={session.spaceTargets.has(spaceKey(space))}
                class:chosen={session.selectedTarget === spaceKey(space)}
                x={-box.width / 2}
                y={-box.height / 2}
                width={box.width}
                height={box.height}
                rx="10"
                role="button"
                tabindex="-1"
                aria-label="Wasteland {space.x},{space.y}"
                onclick={() => session.tapSpace(space)}
                onkeydown={() => {}}
            ></rect>
        </g>
    {/each}

    {#each territories as territory (spaceKey(territory))}
        {@const centre = screenCentre(layout, view, territory)}
        {@const box = cardBox(layout, territory)}
        {@const top = topCard(territory)}
        <g
            class="territory"
            role="button"
            tabindex="-1"
            aria-label="Card {territory.x},{territory.y}"
            transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})"
            onclick={() => session.tapSpace(territory)}
            onkeydown={() => {}}
        >
            <rect
                class="card-shadow"
                x={-box.width / 2 + 4}
                y={-box.height / 2 + 6}
                width={box.width}
                height={box.height}
                rx="10"
            ></rect>
            {#if top.cardId !== undefined && !top.faceDown}<title>{cardSummary(top.cardId)}</title
                >{/if}
            <ZarcanaCard
                cardId={top.cardId}
                faceDown={top.faceDown}
                width={box.width}
                height={box.height}
            />
            {#if territory.layers.length > 1}
                <g transform="translate({box.width / 2 - 18} {-box.height / 2 + 18})">
                    <circle r="14" class="stack"></circle>
                    <text class="stack-count" text-anchor="middle" dy="5"
                        >{territory.layers.length}</text
                    >
                </g>
            {/if}
            {#if session.spaceTargets.has(spaceKey(territory))}
                <rect
                    class="mark"
                    class:chosen={session.selectedTarget === spaceKey(territory)}
                    x={-box.width / 2 - 3}
                    y={-box.height / 2 - 3}
                    width={box.width + 6}
                    height={box.height + 6}
                    rx="12"
                ></rect>
            {/if}
        </g>
    {/each}

    {#each pieces as piece (piece.pyramid.id)}
        {@const key = pieceKey(piece.pyramid.id)}
        <g
            class="piece"
            role="button"
            tabindex="-1"
            aria-label="Pyramid {piece.pyramid.id}"
            transform="translate({piece.at.x} {piece.at.y})"
            onclick={(event) => {
                event.stopPropagation()
                session.tapPiece(piece.pyramid.id)
            }}
            onkeydown={() => {}}
        >
            {#if session.pieceTargets.has(piece.pyramid.id) || session.selectedPiece === piece.pyramid.id}
                <ellipse
                    class="ring"
                    class:chosen={session.selectedPiece === piece.pyramid.id ||
                        session.selectedTarget === key}
                    rx={34 * layout.pieceScale}
                    ry={34 * layout.pieceScale * view.tilt}
                ></ellipse>
            {/if}
            <g transform="scale({layout.pieceScale})">
                <Pyramid
                    color={piece.color}
                    size={STOCK.sizeOf(piece.pyramid.id)}
                    pose={piece.pose}
                    {view}
                    bitmap
                />
            </g>
        </g>
    {/each}

    {#if turned}
        <FacingPicker
            at={turned.at}
            tilt={view.tilt}
            reach={layout.pitch * 0.36}
            grow={1}
            choices={[...FACINGS]}
            optional={true}
            toTable={(facing) => tableFacing(layout, facing)}
            onchoose={(facing) => session.setFacing(facing)}
        />
    {/if}
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
    }
    .wasteland {
        fill: rgb(255 255 255 / 0.02);
        stroke: rgb(214 181 104 / 0.22);
        stroke-width: 2;
        stroke-dasharray: 8 6;
    }
    .wasteland.target,
    .mark {
        fill: rgb(94 240 255 / 0.12);
        stroke: var(--zr-mark);
        stroke-width: 4;
        stroke-dasharray: none;
        cursor: pointer;
    }
    .mark {
        fill: rgb(94 240 255 / 0.08);
        pointer-events: none;
    }
    .wasteland.chosen,
    .mark.chosen {
        stroke: var(--zr-target);
    }
    .card-shadow {
        fill: rgb(0 0 0 / 0.35);
    }
    .stack {
        fill: #1b1308;
        stroke: var(--zr-gold);
        stroke-width: 2;
    }
    .stack-count {
        fill: var(--zr-gold);
        font:
            bold 15px Georgia,
            serif;
    }
    .ring {
        fill: rgb(94 240 255 / 0.18);
        stroke: var(--zr-mark);
        stroke-width: 3;
    }
    .ring.chosen {
        fill: rgb(255 182 72 / 0.25);
        stroke: var(--zr-target);
    }
    .piece,
    .territory {
        cursor: pointer;
    }
</style>
