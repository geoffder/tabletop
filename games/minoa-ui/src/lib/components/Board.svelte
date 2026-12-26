<script lang="ts">
    import { LINES, POSTS, StickColor, type Stick } from '@tabletop/minoa'
    import {
        floodedBy,
        poolId,
        poolLines,
        poolSpots,
        poolSurface,
        type DrawnPool
    } from '$lib/board/water.js'
    import {
        floodBlobs,
        gateInlet,
        hubSubmerged,
        stickSubmerged,
        type Inlet
    } from '$lib/board/pool.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import {
        boardOutline,
        DOT_RADIUS,
        edgeCorners,
        lineEndsOnPlane,
        lineHitArea,
        MAT_SIDE,
        planeOf,
        PIPE_ON_MAT,
        PRINT_WIDTH,
        round,
        type PlanePoint,
        HUB,
        WATER_LEVEL
    } from '$lib/board/geometry.js'
    import { LOOK_DESIGN } from '$lib/board/stickLooks.js'
    import { TRIAL } from '$lib/board/trial.js'
    import {
        hubLooks,
        stickLook,
        wallDust,
        type HubLook,
        type StickLook
    } from '$lib/board/sticks.js'
    import { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import { GRIND, SPLASH } from '$lib/animators/motion.js'
    import { loadLookSheet } from '$lib/board/lookSheet.svelte.js'
    import { feedRuns, fittings, mainRuns, type FeedRun, type PipeRun } from '$lib/board/pipes.js'
    import crackedGround from '$lib/images/tables/table-cracked.webp'
    import StickBody from './StickBody.svelte'
    import LookImage from './LookImage.svelte'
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
    // In the walls-and-water design each post is a hub instead.
    const dotRadius = LOOK_DESIGN === 'walls' ? 0 : DOT_RADIUS
    // Every post's printed hexagon, flat at top and bottom like the board, as one path.
    const dotsPath = $derived(
        POSTS.map((coords) => {
            const centre = planeOf(coords)
            const corners = Array.from({ length: 6 }, (_, corner) => {
                const angle = (Math.PI / 3) * corner
                return {
                    x: centre.x + dotRadius * Math.cos(angle),
                    y: centre.y + dotRadius * Math.sin(angle)
                }
            })
            return view.path(corners)
        }).join(' ')
    )

    const LABEL_SIZE = 17
    // Half the size of the cross on a line a black stick may not go on.
    const CROSS_SIZE = 2.6
    const STONE_TILE = 150
    const DRY_TILE = 110
    // The earth board's cracks are the dry ground's, at its size.
    const stoneTile = TRIAL.board === 'earth' ? DRY_TILE : STONE_TILE
    const WATER_COLORS = ['red', 'blue', 'yellow', 'green'] as const

    // Back to front, so a nearer piece covers the one behind it: the sticks, and the posts' hubs,
    // which are part of the board.
    type Piece =
        | { kind: 'stick'; key: string; stick: Stick; look: StickLook }
        | { kind: 'hub'; key: string; look: HubLook }
    const hubs = $derived(hubLooks(view))
    // Trial: the cracked table drawn round the board, at the board's scale, so it moves and zooms
    // with the board: the ground's figure laid lightly over the table's colour, fading out into
    // the plain table a little way off. The ellipse it fades by is the board's, tilted.
    const grounded = TRIAL.table === 'cracked' && TRIAL.ground === 'board'
    // Beyond the fade the plain table is the page's own, so the ground needs to reach only as far
    // as the fade does.
    const GROUND = { tile: 256, clear: 1.05, gone: 1.75 }
    const groundRadius = $derived(Math.max(...outline.map((point) => Math.hypot(point.x, point.y))))
    const groundBox = $derived.by(() => {
        const r = groundRadius * GROUND.gone
        return { x: -r, y: -r * view.tilt, width: r * 2, height: r * 2 * view.tilt }
    })

    // The terracotta pipes round the board the water comes from, split by the side of the board
    // they lie on, so the near ones are drawn over what lies behind them.
    const mains = $derived(mainRuns(view))
    const feeds = $derived(feedRuns(view))
    const collars = $derived(fittings(view))
    const droppingIds = $derived(new Set(animator.dropping.map((stick) => stick.id)))
    const pieces: Piece[] = $derived(
        [
            ...animator.sticks.map((stick): Piece => ({
                kind: 'stick',
                key: `stick-${stick.id}`,
                stick,
                look: stickLook(stick.line, stick.color, view)
            })),
            ...hubs.map((look): Piece => ({ kind: 'hub', key: `hub-${look.post}`, look }))
        ].toSorted((a, b) => a.look.at.y - b.look.at.y)
    )

    // The lines that hold a stick, whose hub faces are covered.
    const taken = $derived(new Set(animator.sticks.map((stick) => stick.line)))
    function submergedOf(piece: Piece) {
        return piece.kind === 'stick'
            ? stickSubmerged(piece.stick.line, flooded, view)
            : hubSubmerged(piece.look.post, flooded, taken, view)
    }
    function inletsOf(piece: Piece) {
        return piece.kind === 'stick' && LINES[piece.stick.line].edge
            ? gateInlet(piece.stick.line, flooded, view)
            : []
    }

    // Each sealed triangle's pool and colour.
    const flooded = $derived(floodedBy(animator.pools))
    // Each pool's gates: the water in their notches and the jets over them, by pool.
    const inlets = $derived.by(() => {
        const byPool = new Map<string, Inlet[]>()
        for (const stick of animator.sticks) {
            if (!LINES[stick.line].edge) continue
            for (const inlet of gateInlet(stick.line, flooded, view))
                byPool.set(inlet.water.pool, [...(byPool.get(inlet.water.pool) ?? []), inlet])
        }
        return byPool
    })
    // The gate on each edge line that lets water into a pool, for the water down its feed.
    const feeding = $derived(
        new Map([...inlets.values()].flat().map((inlet) => [Number(inlet.key), inlet]))
    )
    // The front that clips a pool as it fills, grown from where its jets land.
    function blobsOf(pool: DrawnPool) {
        return floodBlobs(
            poolSpots(pool, view, 0),
            (inlets.get(pool.key) ?? []).map((inlet) => inlet.landing),
            view
        )
    }
    // The water's colour runs from the far side of the board, lighter, to the near side.
    const depth = $derived({ top: frame.y, bottom: frame.y + frame.height })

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

    // A line a black stick may not go on, marked where play may still matter: not in a region
    // already flooded, whose colour no stick can change.
    const shownForbidden = $derived(
        session.forbidden.filter(
            (line) =>
                !LINES[line].triangles.every((triangle) => {
                    const color = flooded.get(triangle)?.color
                    return color !== undefined && color !== 'dry'
                })
        )
    )

    // A forbidden line from hub to hub, dashed, and a small cross at its middle.
    function forbiddenSpan(line: number): string {
        const [a, b] = lineEndsOnPlane(line)
        const length = Math.hypot(b.x - a.x, b.y - a.y)
        const trim = HUB.apothem / length
        const at = (t: number) =>
            view.project({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
        const [p, q] = [at(trim), at(1 - trim)]
        return `M${round(p.x)} ${round(p.y)}L${round(q.x)} ${round(q.y)}`
    }
    function forbiddenCross(line: number): string {
        const [a, b] = lineEndsOnPlane(line)
        const { x, y } = view.project({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
        const r = CROSS_SIZE
        return `M${round(x - r)} ${round(y - r)}L${round(x + r)} ${round(y + r)}M${round(x - r)} ${round(y + r)}L${round(x + r)} ${round(y - r)}`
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
</script>

<svg
    {@attach animator.attach}
    {@attach loadLookSheet}
    class="minoa-board"
    viewBox={frame.viewBox}
    width={frame.width}
    height={frame.height}
    role="group"
    aria-label="Minoa board"
>
    {#if grounded}
        <defs>
            <pattern
                id="minoa-ground"
                patternUnits="userSpaceOnUse"
                width={GROUND.tile}
                height={GROUND.tile}
            >
                <image href={crackedGround} width={GROUND.tile} height={GROUND.tile}></image>
            </pattern>
            <radialGradient
                id="minoa-ground-fade"
                gradientUnits="userSpaceOnUse"
                cx="0"
                cy="0"
                r={groundRadius * GROUND.gone}
                gradientTransform="scale(1 {view.tilt})"
            >
                <stop offset={GROUND.clear / GROUND.gone} class="ground-near"></stop>
                <stop offset="1" class="ground-far"></stop>
            </radialGradient>
        </defs>
        <g class="ground" aria-hidden="true">
            <rect {...groundBox} class="ground-base"></rect>
            <rect {...groundBox} fill="url(#minoa-ground)" fill-opacity={TRIAL.tableLevel}></rect>
            <rect {...groundBox} fill="url(#minoa-ground-fade)"></rect>
        </g>
    {/if}
    {#snippet pipe(run: PipeRun)}
        <g class="pipe" class:butt={!run.key.startsWith('main')}>
            <path d={run.d} class="pipe-edge" stroke-width={run.radius * 2 + 1.2}></path>
            <path d={run.d} class="pipe-body" stroke-width={run.radius * 2}></path>
            <path
                d={run.d}
                class="pipe-shade"
                stroke-width={run.radius * 0.8}
                transform="translate({run.radius * 0.3} {run.radius * 0.5})"
            ></path>
            <path
                d={run.d}
                class="pipe-light"
                stroke-width={run.radius * 0.55}
                transform="translate({-run.radius * 0.3} {-run.radius * 0.4})"
            ></path>
        </g>
    {/snippet}

    {#snippet farMains()}
        {#each mains.filter((run) => !run.near) as run (run.key)}
            {@render pipe(run)}
        {/each}
        {#each collars.filter((run) => !run.near) as run (run.key)}
            {@render pipe(run)}
        {/each}
    {/snippet}

    {#snippet feed(run: FeedRun)}
        {@const inlet = feeding.get(run.line)}
        {@render pipe(run)}
        <!-- The pipe's mouth in the notch, and a slug of water running down it as its pool fills. -->
        {#if inlet !== undefined}
            <path
                {@attach animator.poolPart(inlet.water.pool, 'feed')}
                d={run.d}
                pathLength="1"
                class="feed-water"
                stroke="url(#minoa-water-{inlet.water.color.toLowerCase()})"
                stroke-width={run.radius * 1.2}
            ></path>
        {/if}
    {/snippet}

    {#if !PIPE_ON_MAT}
        {@render farMains()}
    {/if}

    <path d={matSide} class="mat-side" fill-rule="evenodd"></path>
    <path d={face} class="mat"></path>
    {#if LOOK_DESIGN === 'walls'}
        <!-- The stone's own figure, laid over the mat's colour. -->
        <pattern
            id="minoa-stone"
            patternUnits="userSpaceOnUse"
            width={stoneTile}
            height={stoneTile}
        >
            <image href={TRIAL.texture} width={stoneTile} height={stoneTile}></image>
        </pattern>
        <path d={face} fill="url(#minoa-stone)" fill-opacity={TRIAL.boardLevel} class="stone-figure"
        ></path>
    {/if}

    {#snippet dust(stick: Stick, side: 'near' | 'far')}
        {#each wallDust(stick.line, view, GRIND.steps, side) as blob (blob.key)}
            <ellipse
                {@attach animator.dust(stick.id)}
                cx={blob.x}
                cy={blob.y}
                rx="0"
                ry="0"
                data-x={blob.x}
                data-y={blob.y}
                data-dx={blob.dx}
                data-dy={blob.dy}
                data-r={blob.r}
                data-beat={blob.beat}
                fill="url(#minoa-dust)"
                class="dust"
            ></ellipse>
        {/each}
    {/snippet}

    <defs>
        <!-- A soft blob of stone dust, thickest in its middle. -->
        <radialGradient id="minoa-dust">
            <stop offset="0" class="dust-thick"></stop>
            <stop offset="0.5" class="dust-thin"></stop>
            <stop offset="1" class="dust-none"></stop>
        </radialGradient>
        <pattern
            id="minoa-dry-figure"
            patternUnits="userSpaceOnUse"
            width={DRY_TILE}
            height={DRY_TILE}
        >
            <image href={TRIAL.dry} width={DRY_TILE} height={DRY_TILE}></image>
        </pattern>
        {#each WATER_COLORS as color (color)}
            <linearGradient
                id="minoa-water-{color}"
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1={depth.top}
                x2="0"
                y2={depth.bottom}
            >
                <stop offset="0" class="water-light water-{color}"></stop>
                <stop offset="1" class="water-deep water-{color}"></stop>
            </linearGradient>
        {/each}
        {#each animator.pools as pool (pool.key)}
            {#if pool.color !== 'dry'}
                <clipPath id={poolId(pool)}>
                    {#each blobsOf(pool) as blob (blob.key)}
                        <ellipse
                            {@attach animator.poolPart(pool.key, 'blob')}
                            cx={blob.x}
                            cy={blob.y}
                            rx={blob.rx}
                            ry={blob.ry}
                            data-rx={blob.rx}
                            data-ry={blob.ry}
                            data-start={blob.start}
                            data-span={blob.span}
                        ></ellipse>
                    {/each}
                </clipPath>
            {/if}
        {/each}
    </defs>

    {#if !PIPE_ON_MAT}
        {#each feeds.filter((run) => !run.near) as run (run.key)}
            {@render feed(run)}
        {/each}
    {/if}

    <path d={linesPath} class="printed" style:--print-width={PRINT_WIDTH}></path>
    <path d={edgePath} class="printed" style:--print-width={PRINT_WIDTH}></path>
    <path d={dotsPath} class="dot"></path>

    <!-- Pipes lying on the mat: the far ones over the print, under the pieces. -->
    {#if PIPE_ON_MAT}
        {@render farMains()}
        {#each feeds.filter((run) => !run.near) as run (run.key)}
            {@render feed(run)}
        {/each}
    {/if}

    <!-- The sealed regions' water, each region one pool, and the board's lines seen through it.
         While a pool fills it is clipped by a growing front (`wrap`). -->
    {#each animator.pools as pool (pool.key)}
        {@const dry = pool.color === 'dry'}
        {@const fill = dry ? TRIAL.dryBase : `url(#minoa-water-${pool.color.toLowerCase()})`}
        <g {@attach animator.poolPart(pool.key, 'wrap')} data-clip={dry ? undefined : poolId(pool)}>
            <path
                {@attach animator.poolPart(pool.key, 'surface')}
                d={poolSurface(pool, view, dry ? 0 : WATER_LEVEL)}
                class="water"
                class:dry
                {fill}
                stroke={fill}
            ></path>
            {#if dry}
                <path
                    {@attach animator.poolPart(pool.key, 'under')}
                    d={poolSurface(pool, view, 0)}
                    fill="url(#minoa-dry-figure)"
                    fill-opacity={TRIAL.dryLevel}
                    class="figure"
                ></path>
            {/if}
            <path
                {@attach animator.poolPart(pool.key, 'under')}
                d={poolLines(pool, view)}
                class="underwater water-line-{pool.color.toLowerCase()}"
                style:--print-width={PRINT_WIDTH}
            ></path>
        </g>
    {/each}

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
    {#each shownForbidden as line (line)}
        {#if LOOK_DESIGN === 'walls'}
            <g {@attach animator.mark} class="forbidden-mark">
                <path d={forbiddenSpan(line)} class="forbidden-dash"></path>
                <path d={forbiddenCross(line)} class="forbidden-cross-under"></path>
                <path d={forbiddenCross(line)} class="forbidden-cross"></path>
            </g>
        {:else}
            <path {@attach animator.mark} d={lineSegment(line)} class="forbidden"></path>
        {/if}
    {/each}

    {#if LOOK_DESIGN !== 'walls'}
        <LastMove />
    {/if}

    <!-- Grit pushed out along the ground round a wall's foot as it grinds into its slot: as it
         catches, and as it seats. -->
    {#if TRIAL.grit !== 'none'}
        {#each animator.dropping as stick (stick.id)}
            {#each ['catch', 'seat'] as beat (beat)}
                <path {@attach animator.grit(stick.id, stick.line)} data-beat={beat} class="grit"
                ></path>
            {/each}
        {/each}
    {/if}

    {#each pieces as piece (piece.key)}
        <g transform="translate({piece.look.at.x} {piece.look.at.y})" class="stick-shadow">
            {#if piece.kind === 'stick'}
                <g {@attach animator.part(piece.stick.id, 'shadow')}>
                    <LookImage look={piece.look.shadow} />
                </g>
            {:else}
                <LookImage look={piece.look.shadow} />
            {/if}
        </g>
    {/each}

    {#each pieces as piece (piece.key)}
        <!-- A dropping wall's dust on its far side, behind it: seen where it rises over the wall
             or past its ends. -->
        {#if piece.kind === 'stick' && TRIAL.grit !== 'none' && droppingIds.has(piece.stick.id)}
            {@render dust(piece.stick, 'far')}
        {/if}
        {#if piece.kind === 'stick'}
            <g
                transform="translate({piece.look.at.x} {piece.look.at.y})"
                class="stick"
                aria-label="{piece.stick.color.toLowerCase()} stick on {session.notation.line(
                    piece.stick.line
                )}"
                role="img"
            >
                <g {@attach animator.part(piece.stick.id, 'body')}>
                    <StickBody look={piece.look} />
                </g>
            </g>
        {:else}
            <g transform="translate({piece.look.at.x} {piece.look.at.y})" class="stick">
                <LookImage look={piece.look.body} />
            </g>
        {/if}
        <!-- The water at this piece: over its foot where it faces the viewer across a pool, in
             a gate's notch, and pouring over the notch as the pool fills. Drawn with the piece,
             so nearer pieces cover it. -->
        {#if TRIAL.water !== 'plain'}
            {#each submergedOf(piece) as part (part.key)}
                <path
                    {@attach animator.poolPart(part.water.pool, 'fade')}
                    d={part.face}
                    fill="url(#minoa-water-{part.water.color.toLowerCase()})"
                    class="submerged"
                ></path>
                <path
                    {@attach animator.poolPart(part.water.pool, 'fade')}
                    d={part.line}
                    class="water-level"
                ></path>
            {/each}
        {/if}
        {#each inletsOf(piece) as inlet (inlet.key)}
            <path
                {@attach animator.poolPart(inlet.water.pool, 'fade')}
                d={inlet.notch}
                fill="url(#minoa-water-{inlet.water.color.toLowerCase()})"
                class="notch-water"
            ></path>
        {/each}
    {/each}

    {#each feeds.filter((run) => run.near) as run (run.key)}
        {@render feed(run)}
    {/each}
    {#each mains.filter((run) => run.near) as run (run.key)}
        {@render pipe(run)}
    {/each}
    {#each collars.filter((run) => run.near) as run (run.key)}
        {@render pipe(run)}
    {/each}

    <!-- Dust thrown up where a dropping wall grinds into its slot, on its near side: over its
         face, so drawn over everything. -->
    {#if TRIAL.grit !== 'none'}
        {#each animator.dropping as stick (stick.id)}
            {@render dust(stick, 'near')}
        {/each}
    {/if}

    <!-- The jets forced out through the notches as a pool fills, over the gates they leave, and
         the water splashing where they land. Drawn by the animator while the pool fills. -->
    {#each [...inlets] as [pool, poolInlets] (pool)}
        {#each poolInlets as inlet (inlet.key)}
            {@const color = inlet.water.color.toLowerCase()}
            {#each SPLASH.rings as delay, index (index)}
                <ellipse
                    {@attach animator.poolPart(pool, 'splash')}
                    cx={inlet.landing.x}
                    cy={inlet.landing.y}
                    rx="0"
                    ry="0"
                    data-delay={delay}
                    class="splash jet-{color}"
                ></ellipse>
            {/each}
            <g {@attach animator.jetPart(pool, inlet.jet)}>
                <path fill="url(#minoa-water-{color})" class="jet jet-edge-{color}"></path>
                <path class="jet-core jet-{color}"></path>
            </g>
        {/each}
    {/each}

    {#if LOOK_DESIGN === 'walls'}
        <LastMove />
    {/if}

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

    .stone-figure {
        pointer-events: none;
    }

    /* Trial: the cracked table round the board, fading into the plain table. */
    .ground {
        pointer-events: none;
    }
    .ground-base {
        fill: var(--minoa-table);
    }
    .ground-near {
        stop-color: var(--minoa-table);
        stop-opacity: 0;
    }
    .ground-far {
        stop-color: var(--minoa-table);
        stop-opacity: 1;
    }

    /* The pipes round the board: Knossos's terracotta. */
    .pipe {
        --pipe-edge: #6a3b26;
        --pipe-body: #a65f40;
        --pipe-light: #cf8f6e;
    }
    .pipe path {
        fill: none;
        stroke-linecap: round;
        pointer-events: none;
    }
    .pipe path {
        stroke-linejoin: round;
    }
    .pipe.butt path {
        stroke-linecap: butt;
    }
    .pipe-shade {
        stroke: var(--pipe-edge);
        stroke-opacity: 0.35;
    }
    .pipe-edge {
        stroke: var(--pipe-edge);
    }
    .pipe-body {
        stroke: var(--pipe-body);
    }
    .feed-water {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
        pointer-events: none;
    }
    .pipe-light {
        stroke: var(--pipe-light);
        stroke-opacity: 0.45;
    }

    .mat-side {
        fill: var(--minoa-mat-side);
    }

    /* A pool's outline in its own water closes the hairline round its holes. */
    .water {
        stroke-width: 0.8;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .water-light.water-red {
        stop-color: var(--minoa-water-red-light);
    }
    .water-deep.water-red {
        stop-color: var(--minoa-water-red-deep);
    }
    .water-light.water-blue {
        stop-color: var(--minoa-water-blue-light);
    }
    .water-deep.water-blue {
        stop-color: var(--minoa-water-blue-deep);
    }
    .water-light.water-yellow {
        stop-color: var(--minoa-water-yellow-light);
    }
    .water-deep.water-yellow {
        stop-color: var(--minoa-water-yellow-deep);
    }
    .water-light.water-green {
        stop-color: var(--minoa-water-green-light);
    }
    .water-deep.water-green {
        stop-color: var(--minoa-water-green-deep);
    }

    .figure {
        pointer-events: none;
    }

    /* The water in front of a piece's foot is clear: its stone shows through, so a gate's face
       runs on under the water and its notch reads as a dip in its top. */
    .submerged {
        fill-opacity: 0.38;
        pointer-events: none;
    }

    /* Where the surface meets a piece: a bright line. */
    .water-level {
        fill: none;
        stroke: #ffffff;
        stroke-width: 0.6;
        stroke-opacity: 0.3;
        stroke-linecap: round;
        pointer-events: none;
    }

    /* Water standing in a notch: the pool running on into it, the stone of its floor through it. */
    .notch-water {
        fill-opacity: 0.42;
        pointer-events: none;
    }

    .jet-red {
        stroke: var(--minoa-water-red-light);
    }
    .jet-blue {
        stroke: var(--minoa-water-blue-light);
    }
    .jet-yellow {
        stroke: var(--minoa-water-yellow-light);
    }
    .jet-green {
        stroke: var(--minoa-water-green-light);
    }

    /* A jet of water, seen only while its pool fills: the water, its edge softened, and the
       streaks of light running down its middle. */
    .jet,
    .jet-core,
    .splash {
        opacity: 0;
        stroke-linecap: round;
        stroke-linejoin: round;
        pointer-events: none;
    }

    .jet {
        stroke-width: 0.8;
    }
    .jet-edge-red {
        stroke: var(--minoa-water-red-deep);
    }
    .jet-edge-blue {
        stroke: var(--minoa-water-blue-deep);
    }
    .jet-edge-yellow {
        stroke: var(--minoa-water-yellow-deep);
    }
    .jet-edge-green {
        stroke: var(--minoa-water-green-deep);
    }

    .jet-core {
        fill: none;
        stroke-width: 0.9;
        stroke-dasharray: 2 3.5;
    }

    /* Stone dust ground off a wall as it goes into its slot. */
    .dust {
        opacity: 0;
        pointer-events: none;
    }
    .dust-thick {
        stop-color: #aaa49b;
        stop-opacity: 0.55;
    }
    .dust-thin {
        stop-color: #b7b1a8;
        stop-opacity: 0.28;
    }
    .dust-none {
        stop-color: #c4beb4;
        stop-opacity: 0;
    }

    /* Grit pushed out round a wall's foot as it grinds into its slot. */
    .grit {
        opacity: 0;
        fill: #8f897e;
        fill-opacity: 0.22;
        stroke: #8f897e;
        stroke-linejoin: round;
        pointer-events: none;
    }

    /* A ring thrown out where a jet lands. */
    .splash {
        fill: none;
        stroke-width: 1.2;
    }

    .water-line-dry {
        stroke: #6b5d48;
    }

    .underwater {
        fill: none;
        stroke-width: var(--print-width);
        stroke-linecap: round;
        stroke-opacity: 0.16;
        pointer-events: none;
    }

    .water-line-red {
        stroke: var(--minoa-water-red-line);
    }
    .water-line-blue {
        stroke: var(--minoa-water-blue-line);
    }
    .water-line-yellow {
        stroke: var(--minoa-water-yellow-line);
    }
    .water-line-green {
        stroke: var(--minoa-water-green-line);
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

    .forbidden-mark {
        pointer-events: none;
    }

    .forbidden-dash {
        stroke: var(--minoa-forbidden);
        stroke-width: 1.1;
        stroke-dasharray: 2.4 2.8;
        stroke-linecap: round;
        stroke-opacity: 0.6;
    }

    .forbidden-cross-under {
        stroke: #ffffff;
        stroke-width: 3;
        stroke-linecap: round;
        stroke-opacity: 0.8;
    }

    .forbidden-cross {
        stroke: var(--minoa-forbidden);
        stroke-width: 1.5;
        stroke-linecap: round;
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
