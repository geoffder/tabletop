<script module lang="ts">
    import { EMBLEMS, START_POINT } from '@tabletop/alexandros'
    import { EMBLEM_FIGURES, LINE_WIDTH, placedPath } from '$lib/board/emblems.js'
    import {
        centreOf,
        FRAME,
        GRID_PATH,
        LAND_PATH,
        labelSpace,
        linePath,
        numberPlace,
        outlinePath,
        PIECE_RADIUS,
        pointAt,
        spacePath,
        tilesOf,
        WALL_WIDTH
    } from '$lib/board/layout.js'
    import { EMBLEM_COLORS, SLIP } from '$lib/board/palette.js'

    const FIGURE_SCALE = 0.43

    // The emblems never move, so each kind is one path for its tiles and one or two for its
    // figures.
    const TILES = EMBLEMS.map((emblem) => {
        const spaces = tilesOf(emblem)
        const placed = (path: string) =>
            spaces
                .map((space) => {
                    const { x, y } = centreOf(space)
                    return placedPath(path, x, y, FIGURE_SCALE)
                })
                .join('')
        const { fill, line } = EMBLEM_FIGURES[emblem]
        return {
            emblem,
            color: EMBLEM_COLORS[emblem],
            tiles: spaces.map((space) => spacePath(space, 2.5)).join(''),
            fill: placed(fill),
            line: line === '' ? '' : placed(line)
        }
    })
    const START = pointAt(START_POINT)
</script>

<script lang="ts">
    import { untrack } from 'svelte'
    import type { Point } from '@tabletop/common'
    import {
        DARK_WALLS,
        emblemAt,
        lineOf,
        pointOf,
        type PointId,
        type Province,
        type SpaceId
    } from '@tabletop/alexandros'
    import {
        BoardAnimator,
        guardKey,
        guardsOn,
        type ShownGuard
    } from '$lib/animators/boardAnimator.svelte.js'
    import { discNumberHeight, numberHeight, numberPath } from '$lib/board/numbers.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeProvince } from '$lib/model/describe.js'
    import slipTexture from '$lib/images/slip.webp'
    import Alexander from './Alexander.svelte'
    import SeaFigures from './SeaFigures.svelte'
    import Shield from './Shield.svelte'

    const session = getGameSession()
    const animator = untrack(() => new BoardAnimator(session))
    const uid = $props.id()

    const colorOf = (playerId: string) => session.colors.getPlayerBgColorValue(playerId)
    const inkOf = (playerId: string) => session.colors.getPlayerTextColorValue(playerId)

    // Walls

    const standing = $derived.by(() => {
        const going = new Set(animator.goingWalls)
        const recent = new Set(session.lastTurn.walls)
        const dark: string[] = []
        const red: string[] = []
        const latest: string[] = []
        session.gameState.walls.forEach((id, index) => {
            if (going.has(id)) return
            const path = linePath(id)
            ;(index < DARK_WALLS ? dark : red).push(path)
            if (recent.has(id)) latest.push(path)
        })
        return { dark: dark.join(''), red: red.join(''), latest: latest.join('') }
    })
    const going = $derived(
        animator.goingWalls.map((id) => {
            const { from, to } = lineOf(id)
            return { id, start: pointAt(from), end: pointAt(to) }
        })
    )

    // Provinces

    const plan = $derived(session.choicesShown ? session.marchPlan : undefined)
    const chosen = $derived(session.choicesShown ? session.chosenProvince : undefined)
    const levying = $derived(session.choicesShown && session.levying)

    const lands = $derived.by(() => {
        const state = animator.ground
        const map = plan ? plan.provinces : state.provinceMap()
        const formed = new Set(plan?.formed.map((province) => province.id))
        return map.provinces.map((province) => {
            const garrison = state.garrisonOf(province)
            return {
                province,
                playerId: garrison?.playerId,
                guarded: garrison?.guards.map((guard) => guard.spaceId) ?? [],
                pays: garrison?.guards.length === 1,
                formed: formed.has(province.id)
            }
        })
    })
    const governed = $derived(
        lands.flatMap(({ province, playerId, pays }) =>
            playerId === undefined
                ? []
                : [
                      {
                          id: province.id,
                          color: colorOf(playerId),
                          pays,
                          area: outlinePath(province.spaces)
                      }
                  ]
        )
    )

    const openNow = $derived(
        new Set(
            session.choicesShown
                ? session.provinceViews.filter((view) => view.open).map((v) => v.province.id)
                : []
        )
    )

    // Worths written on the land itself, one for each province.
    const worths = $derived.by(() => {
        if (!session.showValues && !levying && plan === undefined) return []
        const paying = new Set(animator.payments.map((payment) => payment.spaceId))
        return lands.flatMap(({ province, playerId, guarded, pays, formed }) => {
            if (province.emblemSpaces.length === 0) return []
            if (session.isWideOpen(province) && playerId === undefined) return []
            if (!session.showValues && !formed && !(levying && playerId)) return []
            const space = labelSpace(province.spaces, guarded)
            if (space === undefined || paying.has(space)) return []
            const centre = centreOf(space)
            const open = openNow.has(province.id) && plan === undefined && !levying
            const text = levying && pays ? `+${province.value}` : `${province.value}`
            const { x, y } = formed || open ? centre : numberPlace(space)
            const height = formed || open ? discNumberHeight(text) : numberHeight(text)
            return [
                {
                    id: province.id,
                    centre,
                    number: numberPath(text, x, y, height),
                    faint: (playerId !== undefined && !pays) || (levying && playerId === undefined),
                    formed,
                    open
                }
            ]
        })
    })

    const choosable = $derived(
        session.choicesShown && !session.canMarch
            ? session.provinceViews.filter((view) => session.canChoose(view))
            : []
    )

    // Guards

    const guards = $derived<ShownGuard[]>([...guardsOn(session.gameState), ...animator.arriving])
    const posted = $derived(new Set(chosen?.plan?.guards ?? []))
    const ousted = $derived(
        new Set(
            chosen?.plan && !chosen.mine
                ? chosen.garrison?.guards.map((guard) => guard.spaceId)
                : []
        )
    )
    const me = $derived(session.myPlayer?.id)

    // The march

    const targets = $derived(session.choicesShown ? session.marchTargets : [])
    const targetPath = $derived(targets.map(({ spaceId }) => spacePath(spaceId, 4)).join(''))
    const points = $derived(
        session.choicesShown ? [...session.marchPoints].map(([id]) => ({ id, ...pointAt(id) })) : []
    )
    const end = $derived(plan?.route.at(-1))
    const newWalls = $derived(plan?.built.map(linePath).join('') ?? '')
    const standsAt = $derived(end === undefined ? animator.alexander : pointAt(end))
    const elsewhere = $derived(plan?.otherPoints.map((id) => ({ id, ...pointAt(id) })) ?? [])

    function press(action: () => void) {
        return {
            onclick: action,
            onkeydown: (event: KeyboardEvent) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                action()
            }
        }
    }

    function tapOff(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('[role="button"]')) return
        session.letGo()
    }

    function placeName(id: PointId): string {
        const { x, y } = pointOf(id)
        return `${x}, ${y}`
    }

    function guardSpaceLabel(space: SpaceId): string {
        const emblem = emblemAt(space) ?? ''
        return posted.has(space) ? `Guard on the ${emblem}` : `Post a guard on the ${emblem}`
    }

    function provinceLabel(province: Province, playerId: string | undefined): string {
        const holder = playerId === undefined ? undefined : session.getPlayerName(playerId)
        return describeProvince(province, holder)
    }
</script>

{#snippet wallLine({ start, end: to }: { start: Point; end: Point }, kind: string)}
    <line x1={start.x} y1={start.y} x2={to.x} y2={to.y} class={kind}></line>
{/snippet}

<!-- Tapping the sea lets go of the latest choice; Undo does the same from the keyboard. -->
<div class="tap-off" role="presentation" onclick={tapOff}>
    <svg
        class="board"
        style:--wall={WALL_WIDTH}
        role="group"
        aria-label="Map of the empire"
        viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.width} ${FRAME.height}`}
        width={FRAME.width}
        height={FRAME.height}
        {@attach animator.attach}
    >
        <defs>
            <pattern id={`${uid}-slip`} width="260" height="260" patternUnits="userSpaceOnUse">
                <image href={slipTexture} width="260" height="260"></image>
            </pattern>
            <radialGradient id="alexandros-gold" cx="36%" cy="30%" r="80%">
                <stop offset="0" stop-color="#fff0a8"></stop>
                <stop offset="0.42" stop-color="#eebb3c"></stop>
                <stop offset="1" stop-color="#a86c12"></stop>
            </radialGradient>
        </defs>

        <g class="still">
            <!-- Rings of water round the coast, as a painter bands a vase. -->
            <path d={LAND_PATH} class="ring" stroke="#6d3a1e" stroke-width="58" opacity="0.5"
            ></path>
            <path d={LAND_PATH} class="ring" stroke="#1d1512" stroke-width="54"></path>
            <path d={LAND_PATH} class="ring" stroke="#96502a" stroke-width="34" opacity="0.75"
            ></path>
            <path d={LAND_PATH} class="ring" stroke="#1d1512" stroke-width="29"></path>
            <path d={LAND_PATH} class="ring" stroke="#d07a42" stroke-width="13"></path>
            <SeaFigures />
            <path d={LAND_PATH} fill={`url(#${uid}-slip)`}></path>

            {#each governed as land (land.id)}
                <path
                    d={land.area}
                    fill={land.color}
                    fill-opacity={land.pays ? 0.5 : 0.28}
                    fill-rule="evenodd"
                ></path>
            {/each}

            <path d={GRID_PATH} class="grid"></path>

            {#each TILES as { emblem, color, tiles, fill, line } (emblem)}
                <path d={tiles} fill={color}></path>
                <path d={fill} fill={SLIP} fill-rule="evenodd"></path>
                {#if line}
                    <path
                        d={line}
                        fill="none"
                        stroke={SLIP}
                        stroke-width={LINE_WIDTH * FIGURE_SCALE}
                        stroke-linecap="round"
                    ></path>
                {/if}
            {/each}

            <g transform={`translate(${START.x} ${START.y})`}>
                <circle r="13" fill="#1d1512"></circle>
                <circle r="13" fill="none" stroke="#d07a42" stroke-width="3"></circle>
                <circle r="5" fill="#d07a42"></circle>
            </g>

            {#each worths as worth (worth.id)}
                {#if worth.formed || worth.open}
                    <g transform={`translate(${worth.centre.x} ${worth.centre.y})`}>
                        <circle r={PIECE_RADIUS} fill="#150d0a"></circle>
                        {#if worth.open}
                            <circle r={PIECE_RADIUS - 2} class="open"></circle>
                            <circle r={PIECE_RADIUS - 5.5} fill={SLIP}></circle>
                        {/if}
                    </g>
                {/if}
                <path
                    d={worth.number}
                    class="number"
                    class:formed-number={worth.formed}
                    opacity={worth.faint ? 0.4 : 1}
                ></path>
            {/each}

            <path d={standing.dark} class="wall"></path>
            <path d={standing.dark} class="stones"></path>
            <path d={standing.red} class="wall red"></path>
            <path d={standing.red} class="stones red"></path>
            {#if plan === undefined}
                <path d={standing.latest} class="stones latest"></path>
            {/if}
            {#each animator.newWalls as wall (wall.id)}
                <g {@attach animator.wallAt(wall.id)}>
                    {@render wallLine(wall, `wall${wall.red ? ' red' : ''}`)}
                    {@render wallLine(wall, 'stones latest')}
                </g>
            {/each}
            {#each going as wall (wall.id)}
                <g {@attach animator.wallAt(wall.id)}>
                    {@render wallLine(wall, 'wall')}
                    {@render wallLine(wall, 'stones')}
                </g>
            {/each}
        </g>

        {#each choosable as view (view.province.id)}
            <path
                d={outlinePath(view.province.spaces)}
                class="land-target"
                class:chosen={view.province.id === chosen?.province.id}
                role="button"
                tabindex="0"
                aria-label={provinceLabel(view.province, view.garrison?.playerId)}
                aria-pressed={view.province.id === chosen?.province.id}
                {...press(() => session.chooseProvince(view.province.id))}
            ></path>
        {/each}
        {#if chosen}
            <path d={outlinePath(chosen.province.spaces, 11)} class="mark under still"></path>
            <path d={outlinePath(chosen.province.spaces, 11)} class="mark still"></path>
        {/if}

        <g class="still">
            {#each guards as guard (guardKey(guard))}
                {@const { x, y } = centreOf(guard.spaceId)}
                <g
                    transform={`translate(${x} ${y})`}
                    opacity={ousted.has(guard.spaceId) ? 0.45 : undefined}
                >
                    <circle cx="1.5" cy="3" r={PIECE_RADIUS} class="shade"></circle>
                    <g {@attach animator.guardAt(guardKey(guard))}>
                        <Shield
                            color={colorOf(guard.playerId)}
                            ink={inkOf(guard.playerId)}
                            emblem={emblemAt(guard.spaceId)}
                        />
                    </g>
                </g>
            {/each}
        </g>

        {#if chosen?.plan && me}
            {#each chosen.province.emblemSpaces as space (space)}
                {@const { x, y } = centreOf(space)}
                <g
                    transform={`translate(${x} ${y})`}
                    class="post"
                    role="button"
                    tabindex="0"
                    aria-label={guardSpaceLabel(space)}
                    aria-pressed={posted.has(space)}
                    {...press(() => session.pressGuardSpace(space))}
                >
                    <circle r="34" class="hit"></circle>
                    {#if posted.has(space)}
                        <Shield color={colorOf(me)} ink={inkOf(me)} emblem={emblemAt(space)} />
                        <circle r={PIECE_RADIUS - 1.5} class="planned"></circle>
                    {/if}
                </g>
            {/each}
        {/if}

        {#if targets.length > 0}
            <g class="still">
                {#if plan}
                    <path d={newWalls} class="wall"></path>
                    <path d={newWalls} class="ghost" class:red={plan.red}></path>
                {:else}
                    <path d={targetPath} class="mark under"></path>
                    <path d={targetPath} class="mark"></path>
                {/if}
            </g>
            <!-- Seen only under a pointer or with the keyboard: Other way does the same. -->
            {#each elsewhere as point (point.id)}
                <g
                    transform={`translate(${point.x} ${point.y})`}
                    class="point other"
                    role="button"
                    tabindex="0"
                    aria-label={`Go by ${placeName(point.id)}`}
                    {...press(() => session.chooseWayThrough(point.id))}
                >
                    <circle r="40" class="hit"></circle>
                    <circle r="9" class="dot"></circle>
                </g>
            {/each}
            {#each points as point (point.id)}
                <g
                    transform={`translate(${point.x} ${point.y})`}
                    class="point"
                    role="button"
                    tabindex="0"
                    aria-label={`Stop at ${placeName(point.id)}`}
                    aria-pressed={point.id === end}
                    {...press(() => session.choosePoint(point.id))}
                >
                    <circle r="46" class="hit"></circle>
                    <circle r="28" class="focus"></circle>
                    {#if point.id !== end}
                        <circle r={plan ? 9 : 15} class="dot"></circle>
                    {/if}
                </g>
            {/each}
        {/if}

        <!-- While a march is weighed Alexander stands where it would end, and a ring where he is. -->
        <g class="still" transform={`translate(${standsAt.x} ${standsAt.y})`}>
            <g class="alexander" {@attach animator.alexanderAt}>
                <Alexander />
            </g>
        </g>
        {#if plan}
            <circle cx={animator.alexander.x} cy={animator.alexander.y} r="11" class="origin still"
            ></circle>
        {/if}

        <g class="still">
            {#each animator.payments as payment (payment.spaceId)}
                {@const { x, y } = centreOf(payment.spaceId)}
                <g transform={`translate(${x} ${y})`}>
                    <g {@attach animator.paymentAt(payment.spaceId)}>
                        <circle r="25" fill={colorOf(payment.playerId)}></circle>
                        <circle r="25" fill="none" stroke={SLIP} stroke-width="3"></circle>
                        <path
                            d={numberPath(`+${payment.value}`, 0, 0, 23)}
                            fill={inkOf(payment.playerId)}
                        ></path>
                    </g>
                </g>
            {/each}
        </g>
    </svg>
</div>

<style>
    .tap-off {
        display: contents;
    }

    .board {
        display: block;
        overflow: hidden;
        user-select: none;
    }

    .still {
        pointer-events: none;
    }

    .ring {
        fill: none;
        stroke-linejoin: round;
    }

    .grid {
        fill: none;
        stroke: #7b5636;
        stroke-width: 1.6;
        stroke-opacity: 0.42;
    }

    /* A wall seen from above: dressed stones in a row, dark round the edge and at the joints. */
    .wall {
        fill: none;
        stroke: #21140e;
        stroke-width: var(--wall);
        stroke-linecap: round;
    }

    .stones {
        fill: none;
        stroke: #8d7a69;
        stroke-width: 7.5;
        stroke-dasharray: 30.33 3;
        stroke-dashoffset: -1.5;
    }

    .wall.red {
        stroke: #5e0f0a;
    }

    .stones.red {
        stroke: #d2402f;
    }

    /* The walls of the latest march. */
    .stones.latest {
        stroke: #ffc27d;
    }

    .shade {
        fill: #1a0f0a;
        fill-opacity: 0.3;
    }

    /* Written on the land in the painter's ink. */
    .number {
        fill: #2a1b14;
    }

    /* A province the player could take now. */
    .open {
        fill: var(--sx-mark);
    }

    /* A province the march being weighed would form or cut down. */
    .formed-number {
        fill: var(--sx-mark);
    }

    /* Choices: cyan over a dark band. */
    .mark {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 4;
        stroke-linejoin: round;
    }

    .mark.under {
        stroke: #0d0806;
        stroke-opacity: 0.8;
        stroke-width: 7.5;
    }

    .planned {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 3;
    }

    /* The walls a march would add, laid where they would stand. */
    .ghost {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 7.5;
        stroke-linecap: round;
    }

    .ghost.red {
        stroke: #ff6a52;
    }

    .origin {
        fill: #21140e;
        stroke: #ffd36b;
        stroke-width: 4;
    }

    .hit {
        fill: transparent;
    }

    .land-target {
        fill: transparent;
        fill-rule: evenodd;
        cursor: pointer;
        outline: none;
    }

    .land-target:focus-visible {
        stroke: var(--sx-mark);
        stroke-width: 6;
    }

    .post,
    .point {
        cursor: pointer;
        outline: none;
    }

    .dot {
        fill: var(--sx-mark);
        stroke: #0d0806;
        stroke-width: 4;
    }

    .other .dot {
        visibility: hidden;
    }

    .other:focus-visible .dot {
        visibility: visible;
    }

    .focus {
        fill: none;
    }

    .post:focus-visible .hit,
    .point:focus-visible .focus {
        stroke: var(--sx-mark);
        stroke-width: 5;
    }

    @media (hover: hover) {
        .land-target:hover {
            fill: rgb(94 240 255 / 0.12);
        }

        .point:hover .dot {
            fill: #ffffff;
            visibility: visible;
        }

        .post:hover .hit {
            stroke: var(--sx-mark);
            stroke-width: 4;
        }
    }
</style>
