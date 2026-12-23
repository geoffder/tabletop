<script lang="ts">
    import { LINES, POSTS, StickColor, type Stick } from '@tabletop/minoa'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import {
        boardOutline,
        DOT_RADIUS,
        edgeCorners,
        lineEndsOnPlane,
        lineHitArea,
        MAT_SIDE,
        planeOf,
        SHADE_DEPTH,
        PRINT_WIDTH,
        round,
        type PlanePoint
    } from '$lib/board/geometry.js'
    import { stickLook } from '$lib/board/sticks.js'
    import { regionPath } from '$lib/board/regions.js'
    import { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import StickBody from './StickBody.svelte'
    import LastMove from './LastMove.svelte'

    const session = getGameSession()
    const animator = new BoardAnimator(session)

    const view = $derived(session.view)
    const frame = $derived(
        view.frame(session.showCoordinates ? session.notation.labels.map((label) => label.at) : [])
    )
    const outline = $derived(boardOutline())
    const face = $derived(view.path(outline))
    // The mat's near edge: its outline less the outline moved down by its thickness.
    const MAT = { thickness: MAT_SIDE }
    const matSide = $derived(
        `${shifted(outline, view.height(MAT.thickness))} ${shifted(outline, 0)}`
    )
    // The board's shadow on the table past its near edges: three crisp, evenly spaced bands of
    // flat tone reaching 18 units down, together darkening the table by 36%.
    const SHADE = { depth: SHADE_DEPTH, strength: 0.36, bands: 3 }
    const shadeOpacity = 1 - Math.pow(1 - SHADE.strength, 1 / SHADE.bands)
    const shadeSteps = Array.from(
        { length: SHADE.bands },
        (_, i) => view.height(MAT.thickness) + (SHADE.depth * (i + 1)) / SHADE.bands
    )
    function shifted(points: readonly PlanePoint[], by: number): string {
        return (
            points
                .map((point, index) => {
                    const { x, y } = view.project(point)
                    return `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y + by)}`
                })
                .join(' ') + ' Z'
        )
    }

    // The printed lines: every inner line, and the edge hexagon as one path.
    const linesPath = $derived(
        LINES.filter((line) => !line.edge)
            .map((line) => {
                const [a, b] = lineEndsOnPlane(line.index).map((point) => view.project(point))
                return `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`
            })
            .join('')
    )
    const edgePath = $derived(view.path(edgeCorners()))
    // Every post's printed hexagon, flat at top and bottom like the board, as one path.
    const dotsPath = $derived(
        POSTS.map((coords) => {
            const centre = planeOf(coords)
            const corners = Array.from({ length: 6 }, (_, corner) => {
                const angle = (Math.PI / 3) * corner
                return {
                    x: centre.x + DOT_RADIUS * Math.cos(angle),
                    y: centre.y + DOT_RADIUS * Math.sin(angle)
                }
            })
            return view.path(corners)
        }).join(' ')
    )

    const LABEL_SIZE = 17

    // Back to front, so a nearer stick covers the one behind it.
    const sticks = $derived(
        animator.sticks
            .map((stick) => ({ stick, look: stickLook(stick.line, stick.color, view) }))
            .toSorted((a, b) => a.look.at.y - b.look.at.y)
    )

    // The colour a stick on `line` takes from the viewer: their own on an edge line, black inside.
    function colorFor(line: number): StickColor | undefined {
        if (!LINES[line].edge) return StickColor.Black
        return session.myColor
    }

    let hovered: number | undefined = $state()
    let focused: number | undefined = $state()
    const preview = $derived.by(() => {
        // A move playing shows nothing new until it lands.
        if (session.moving || hovered === undefined) return undefined
        if (!session.placements.includes(hovered)) return undefined
        const color = colorFor(hovered)
        return color === undefined ? undefined : stickLook(hovered, color, view)
    })

    function hitPath(line: number): string {
        return view.path(lineHitArea(line))
    }

    function lineSegment(line: number): string {
        const [a, b] = lineEndsOnPlane(line).map((point) => view.project(point))
        return `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`
    }

    function describe(line: number): string {
        const name = session.notation.line(line)
        const color = colorFor(line)
        return `place a ${color?.toLowerCase() ?? ''} stick on ${name}`
    }

    function onKey(event: KeyboardEvent, line: number) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            session.place(line)
        }
    }

    // A tap fires pointer enter and leave round its click; only a hovering pointer previews.
    function hoverable(event: PointerEvent): boolean {
        return event.pointerType !== 'touch'
    }

    function key(stick: Stick): number {
        return stick.id
    }
</script>

<svg
    {@attach animator.attach}
    class="minoa-board"
    viewBox={frame.viewBox}
    width={frame.width}
    height={frame.height}
    role="group"
    aria-label="Minoa board"
>
    <g class="shade" style:--band={shadeOpacity}>
        {#each shadeSteps as step (step)}
            <path d={`${shifted(outline, step)} ${shifted(outline, 0)}`} fill-rule="evenodd"></path>
        {/each}
    </g>
    <path d={matSide} class="mat-side" fill-rule="evenodd"></path>
    <path d={face} class="mat"></path>

    {#each animator.tints as tint (tint.key)}
        <path
            {@attach animator.tint(tint.key)}
            d={regionPath(tint, view)}
            class="tint tint-{tint.color.toLowerCase()}"
        ></path>
    {/each}

    <path d={linesPath} class="printed" style:--print-width={PRINT_WIDTH}></path>
    <path d={edgePath} class="printed" style:--print-width={PRINT_WIDTH}></path>
    <path d={dotsPath} class="dot"></path>

    {#if session.showCoordinates}
        {#each session.notation.labels as label (label.key)}
            <text
                x={label.at.x}
                y={label.at.y}
                dy={LABEL_SIZE * 0.35}
                font-size={LABEL_SIZE}
                class="coordinate-label">{label.text}</text
            >
        {/each}
    {/if}

    <!-- Lines a black stick may not go on: it would close off a region with no edge line. -->
    {#each session.forbidden as line (line)}
        <path {@attach animator.mark} d={lineSegment(line)} class="forbidden"></path>
    {/each}

    <LastMove layer="board" />

    {#each sticks as { stick, look } (key(stick))}
        <g transform="translate({look.at.x} {look.at.y})" class="stick-shadow">
            <g {@attach animator.part(stick.id, 'shadow')}>
                <path d={look.foot} class="shadow wide" transform="translate(2.4 3.4)"></path>
                <path d={look.foot} class="shadow" transform="translate(1.6 2.4)"></path>
            </g>
        </g>
    {/each}

    {#each sticks as { stick, look } (key(stick))}
        <g
            transform="translate({look.at.x} {look.at.y})"
            class="stick"
            aria-label="{stick.color.toLowerCase()} stick on {session.notation.line(stick.line)}"
            role="img"
        >
            <g {@attach animator.part(stick.id, 'body')}>
                <StickBody {look} />
            </g>
        </g>
    {/each}

    <LastMove layer="top" />

    {#if preview}
        <g
            {@attach animator.mark}
            transform="translate({preview.at.x} {preview.at.y})"
            class="preview"
        >
            <StickBody look={preview} />
        </g>
    {/if}

    {#if focused !== undefined && session.placements.includes(focused)}
        <path {@attach animator.mark} d={lineSegment(focused)} class="focus-line"></path>
    {/if}

    {#each session.placements as line (line)}
        <path
            d={hitPath(line)}
            class="target"
            role="button"
            tabindex="0"
            aria-label={describe(line)}
            onclick={() => session.place(line)}
            onkeydown={(event) => onKey(event, line)}
            onpointerenter={(event) => {
                if (hoverable(event)) hovered = line
            }}
            onpointerleave={() => {
                if (hovered === line) hovered = undefined
            }}
            onfocus={(event) => {
                if (event.currentTarget.matches(':focus-visible')) focused = line
            }}
            onblur={() => {
                if (focused === line) focused = undefined
            }}
        ></path>
    {/each}
</svg>

<style>
    .minoa-board {
        overflow: visible;
        user-select: none;
    }

    .mat {
        fill: var(--minoa-mat);
    }

    .mat-side {
        fill: var(--minoa-mat-side);
    }

    .shade path {
        fill: var(--minoa-shade);
        fill-opacity: var(--band);
    }

    .tint {
        fill-opacity: 0.32;
        pointer-events: none;
    }

    .tint-red {
        fill: var(--minoa-tint-red);
    }
    .tint-blue {
        fill: var(--minoa-tint-blue);
    }
    .tint-yellow {
        fill: var(--minoa-tint-yellow);
    }
    .tint-green {
        fill: var(--minoa-tint-green);
    }

    .printed {
        fill: none;
        stroke: var(--minoa-print);
        stroke-width: var(--print-width);
        stroke-linecap: round;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .dot {
        fill: var(--minoa-dot);
        pointer-events: none;
    }

    .coordinate-label {
        fill: var(--minoa-label);
        font-weight: 600;
        letter-spacing: 0.6px;
        text-anchor: middle;
        pointer-events: none;
    }

    .forbidden {
        stroke: var(--minoa-forbidden);
        stroke-width: 1.6;
        stroke-linecap: round;
        pointer-events: none;
    }

    .stick-shadow,
    .stick {
        pointer-events: none;
    }

    .shadow {
        fill: #1c1a16;
        fill-opacity: 0.2;
    }

    .shadow.wide {
        fill-opacity: 0.1;
        stroke: #1c1a16;
        stroke-opacity: 0.1;
        stroke-width: 3;
        stroke-linejoin: round;
    }

    .preview {
        opacity: 0.55;
        pointer-events: none;
    }

    .focus-line {
        stroke: var(--minoa-mark);
        stroke-width: 3;
        stroke-linecap: round;
        pointer-events: none;
    }

    .target {
        fill: transparent;
        cursor: pointer;
        outline: none;
    }
</style>
