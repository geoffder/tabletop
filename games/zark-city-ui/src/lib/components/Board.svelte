<script lang="ts">
    import type { Space } from '@tabletop/card-territory'
    import {
        asPyramidColor,
        cardBox,
        cardFootprint,
        placeOnBoard,
        planCentre,
        Pyramid,
        screenCentre
    } from '@tabletop/card-territory-ui'
    import { STOCK } from '@tabletop/zark-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { spaceKey } from '$lib/model/session.svelte.js'
    import ZarkCard from './ZarkCard.svelte'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const view = $derived(session.view)
    const layout = $derived(session.layout)

    const territories = $derived(state.board.territories.toSorted((a, b) => a.y - b.y || a.x - b.x))
    // The empty spaces beside the cards; before the first card, the middle of the table.
    const openings = $derived(
        territories.length === 0 ? [{ x: 0, y: 0 }] : state.board.wastelands()
    )
    const pieces = $derived(
        placeOnBoard(
            state.board.pyramids,
            {
                colorOf: (pieceId) => asPyramidColor(state.faction(STOCK.factionOf(pieceId)).color),
                sizeOf: (pieceId) => STOCK.sizeOf(pieceId)
            },
            layout,
            view,
            { memory: session.layouts, learn: true }
        )
    )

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

    const MARGIN = 24
    const HEADROOM = 70
    const fit = $derived.by(() => {
        const held = [
            ...territories,
            ...openings.filter((space) => session.openings.has(spaceKey(space)))
        ]
        const boxes = (held.length > 0 ? held : openings).map(boxOf)
        const left = Math.min(...boxes.map((box) => box.left)) - MARGIN
        const right = Math.max(...boxes.map((box) => box.right)) + MARGIN
        const top = Math.min(...boxes.map((box) => box.top)) - MARGIN - HEADROOM
        const bottom = Math.max(...boxes.map((box) => box.bottom)) + MARGIN
        return { x: left, y: top, width: right - left, height: bottom - top }
    })
</script>

<svg
    class="board"
    viewBox="{fit.x} {fit.y} {fit.width} {fit.height}"
    width={fit.width}
    height={fit.height}
    role="presentation"
>
    {#each openings as space (spaceKey(space))}
        {@const centre = screenCentre(layout, view, space)}
        {@const box = cardBox(layout, space)}
        <g transform="translate({centre.x} {centre.y}) scale(1 {view.tilt}) rotate({box.turn})">
            <rect
                class="opening"
                class:target={session.openings.has(spaceKey(space))}
                x={-box.width / 2}
                y={-box.height / 2}
                width={box.width}
                height={box.height}
                rx="10"
                role="button"
                tabindex="-1"
                aria-label="Space {space.x},{space.y}"
                onclick={() => session.tapSpace(space)}
                onkeydown={() => {}}
            ></rect>
        </g>
    {/each}

    {#each territories as territory (territory.cardId)}
        {@const centre = screenCentre(layout, view, territory)}
        {@const box = cardBox(layout, territory)}
        {@const key = spaceKey(territory)}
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
            <ZarkCard
                cardId={territory.cardId}
                width={box.width}
                height={box.height}
                minimal={session.minimalFaces}
            />
            {#if session.cardTargets.has(key) || session.selectedSpace === key || session.winningBlock.has(key)}
                <rect
                    class="mark"
                    class:chosen={session.selectedSpace === key}
                    class:won={session.winningBlock.has(key)}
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
            {#if session.pieceTargets.has(piece.pyramid.id) || session.selectedPiece === piece.pyramid.id || session.victim === piece.pyramid.id}
                <ellipse
                    class="ring"
                    class:chosen={session.selectedPiece === piece.pyramid.id ||
                        session.victim === piece.pyramid.id}
                    rx={30 * layout.pieceScale}
                    ry={30 * layout.pieceScale * view.tilt}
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
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
    }
    .opening {
        fill: rgb(255 255 255 / 0.02);
        stroke: rgb(214 181 104 / 0.2);
        stroke-width: 2;
        stroke-dasharray: 8 6;
    }
    .opening.target {
        fill: rgb(94 240 255 / 0.12);
        stroke: var(--zc-mark);
        stroke-width: 4;
        stroke-dasharray: none;
        cursor: pointer;
    }
    .mark {
        fill: rgb(94 240 255 / 0.08);
        stroke: var(--zc-mark);
        stroke-width: 4;
        pointer-events: none;
    }
    .mark.chosen {
        stroke: var(--zc-target);
    }
    .mark.won {
        fill: rgb(255 214 90 / 0.12);
        stroke: #ffd65a;
        stroke-width: 6;
    }
    .card-shadow {
        fill: rgb(0 0 0 / 0.35);
    }
    .ring {
        fill: rgb(94 240 255 / 0.18);
        stroke: var(--zc-mark);
        stroke-width: 3;
    }
    .ring.chosen {
        fill: rgb(255 182 72 / 0.25);
        stroke: var(--zc-target);
    }
    .piece,
    .territory {
        cursor: pointer;
    }
</style>
