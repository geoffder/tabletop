<script lang="ts">
    import { Facing, pieceSize, type PyramidSize } from '@tabletop/gnostica'
    import { lookBox, lookFor } from '$lib/board/looks.js'
    import { LOOK_URLS } from '$lib/board/lookUrls.js'
    import { TILTED_VIEW } from '$lib/board/view.js'
    import { poseOfFacing, pyramidColor } from '$lib/board/placement.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { snapOf } from '$lib/board/snap.js'
    import { drawPyramid } from '$lib/board/pyramid.js'
    import { brushStroke } from '$lib/board/brush.js'

    // What a sword leaves of the pyramid it attacks, drawn small for a phone's prompt: the
    // pyramid standing at its new size, in its colour, as the board draws it, a dark one edged in
    // pale so it does not sink into the dark button; or, destroyed, the pyramid snapped in two and
    // faded as the board shows one taken off, its outline at full strength, under an X of two red
    // strokes of an ink brush.
    let { pieceId, damage }: { pieceId: number; damage: number } = $props()
    const uid = $props.id()
    const session = getGameSession()
    const color = $derived(pyramidColor(session.gameState, pieceId))
    // Colours that would sink into the dark button, given a pale edge to stand out.
    const DARK = new Set(['blue', 'purple', 'black'])
    const left = $derived(pieceSize(pieceId) - damage)
    const shown = $derived((left > 0 ? left : pieceSize(pieceId)) as PyramidSize)
    const look = $derived(lookFor(TILTED_VIEW, color, shown, poseOfFacing(Facing.Up)))
    const href = $derived(look ? LOOK_URLS[look.name] : undefined)
    const box = $derived(look ? lookBox(look) : undefined)
    // Screen pixels per pyramid unit, and the height every glyph takes, a large pyramid's.
    const SCALE = 0.26
    const HEIGHT = 24
    // Centred on the pyramid's foot, its shadow cast off to the right spilling past the box.
    const half = $derived(box ? -box.x : 0)
    const top = $derived(box ? box.y + box.height - HEIGHT / SCALE : 0)

    // Broken as the board breaks a pyramid taken off it in the recent turns: snapped across its
    // middle, the tip end knocked askew (board/snap.ts).
    const snap = $derived(snapOf(TILTED_VIEW, shown, poseOfFacing(Facing.Up)))
    // The pyramid's silhouette, for a dark one's edge and a destroyed one's outline.
    const outline = $derived(
        drawPyramid(TILTED_VIEW, color, shown, poseOfFacing(Facing.Up)).outline
    )
    // An X of two red strokes of an ink brush (board/brush.ts), crossing over the middle of the
    // pyramid. In pyramid units.
    const slashes = $derived.by(() => {
        if (!box) return []
        const centre = { x: 0, y: box.y + box.height * 0.5 }
        const reach = box.height * 0.32
        const width = reach * 0.3
        return [
            brushStroke(
                { x: centre.x - reach * 0.9, y: centre.y - reach },
                { x: centre.x + reach * 0.9, y: centre.y + reach },
                width,
                7
            ),
            brushStroke(
                { x: centre.x + reach * 0.9, y: centre.y - reach * 1.05 },
                { x: centre.x - reach * 0.9, y: centre.y + reach * 0.95 },
                width,
                19
            )
        ]
    })
</script>

{#if box && href}
    <svg
        class="glyph"
        width={2 * half * SCALE}
        height={HEIGHT}
        viewBox="{-half} {top} {2 * half} {HEIGHT / SCALE}"
        aria-hidden="true"
    >
        {#if left > 0}
            {#if DARK.has(color)}<polygon class="edge" points={outline}></polygon>{/if}
            <image {href} x={box.x} y={box.y} width={box.width} height={box.height}></image>
        {:else}
            <defs>
                <clipPath id="{uid}-base" clipPathUnits="userSpaceOnUse">
                    <polygon points={snap.base}></polygon>
                </clipPath>
                <clipPath id="{uid}-tip" clipPathUnits="userSpaceOnUse">
                    <polygon points={snap.tip}></polygon>
                </clipPath>
            </defs>
            <g class="broken" style:--outline="var(--gn-recent-{color})">
                <g clip-path="url(#{uid}-base)">
                    <image {href} x={box.x} y={box.y} width={box.width} height={box.height}></image>
                    <polygon class="wash" points={outline}></polygon>
                    <polygon class="rim" points={outline}></polygon>
                </g>
                <g transform={snap.tipTransform}>
                    <g clip-path="url(#{uid}-tip)">
                        <image {href} x={box.x} y={box.y} width={box.width} height={box.height}
                        ></image>
                        <polygon class="wash" points={outline}></polygon>
                        <polygon class="rim" points={outline}></polygon>
                    </g>
                </g>
            </g>
            {#each slashes as slash, index (index)}
                <!-- A faint dark copy a touch below, so the red parts from the pyramid. -->
                <g class="ink-shadow" transform="translate(1.2 1.6)">
                    <path d={slash.body}></path>
                </g>
                <g class="ink">
                    <path class="underside" d={slash.body}></path>
                    <path d={slash.core}></path>
                    <path class="sheen" d={slash.sheen}></path>
                    {#each slash.spatter as fleck, at (at)}
                        <circle cx={fleck.x} cy={fleck.y} r={fleck.r}></circle>
                    {/each}
                </g>
            {/each}
        {/if}
    </svg>
{/if}

<style>
    .glyph {
        display: block;
        overflow: visible;
    }

    /* A dark pyramid's pale edge, a stroke along its silhouette drawn under it. */
    .edge {
        fill: #efe6d0;
        stroke: #efe6d0;
        stroke-width: 7;
        stroke-linejoin: round;
        opacity: 0.85;
    }

    /* Faded as the board fades a pyramid taken off, by a wash of the button's own colour over
       it rather than an opacity, which WebKit draws as a layer with hairline edges; its outline
       kept at full strength in its colour (pale for black). */
    .wash {
        fill: var(--gn-panel);
        opacity: 0.62;
    }

    /* Not "outline": Tailwind's class of that name draws a CSS outline round the element. */
    .rim {
        fill: none;
        stroke: var(--outline);
        stroke-width: 4;
        stroke-linejoin: round;
    }

    /* Red ink. */
    .ink {
        fill: #e2402e;
    }

    .ink .underside {
        fill: #a5241a;
    }

    .ink .sheen {
        fill: #ff9a7c;
        opacity: 0.8;
    }

    .ink-shadow {
        fill: rgb(20 8 12 / 0.55);
    }
</style>
