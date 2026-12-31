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
        outlinePath,
        pointAt,
        routePath,
        spacePath,
        tilesOf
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
    import { numberPath } from '$lib/board/numbers.js'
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
                          area: outlinePath(province.spaces),
                          edge: outlinePath(province.spaces, 9)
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

    const badges = $derived.by(() => {
        if (!session.showValues && !levying && plan === undefined) return []
        return lands.flatMap(({ province, playerId, pays, formed }) => {
            if (province.emblemSpaces.length === 0) return []
            if (session.isWideOpen(province) && playerId === undefined) return []
            if (!session.showValues && !formed && !(levying && playerId)) return []
            const space = labelSpace(province.spaces)
            if (space === undefined) return []
            const { x, y } = centreOf(space)
            const text = levying && pays ? `+${province.value}` : `${province.value}`
            return [
                {
                    id: province.id,
                    x,
                    y,
                    number: numberPath(text, x, y, text.length > 2 ? 26 : 31),
                    color: playerId === undefined ? undefined : colorOf(playerId),
                    ink: playerId === undefined ? undefined : inkOf(playerId),
                    faint: (playerId !== undefined && !pays) || (levying && playerId === undefined),
                    formed,
                    open: openNow.has(province.id) && plan === undefined && !levying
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
    const routeWalls = $derived(plan?.built.map(linePath).join('') ?? '')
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

<!-- Tapping the sea lets go of the latest choice; Undo does the same from the keyboard. -->
<div class="tap-off" role="presentation" onclick={tapOff}>
    <svg
        class="board"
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
                    fill-opacity={land.pays ? 0.4 : 0.22}
                    fill-rule="evenodd"
                ></path>
                <path d={land.edge} class="border" stroke={land.color}></path>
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

            {#each badges as badge (badge.id)}
                <circle
                    cx={badge.x}
                    cy={badge.y}
                    r="24"
                    fill={badge.color ?? SLIP}
                    stroke={badge.color ? SLIP : '#6b4a33'}
                    stroke-width={badge.color ? 3 : 2}
                    opacity={badge.faint ? 0.55 : 1}
                ></circle>
                {#if badge.open || badge.formed}
                    <circle cx={badge.x} cy={badge.y} r="26" class="mark under"></circle>
                    <circle cx={badge.x} cy={badge.y} r="26" class="mark"></circle>
                {/if}
                <path d={badge.number} fill={badge.ink ?? '#3a241a'} opacity={badge.faint ? 0.6 : 1}
                ></path>
            {/each}

            <path d={standing.dark} class="wall"></path>
            <path d={standing.dark} class="stones"></path>
            <path d={standing.red} class="wall red"></path>
            <path d={standing.red} class="stones red"></path>
            <path d={standing.latest} class="stones latest"></path>
            {#each animator.newWalls as wall (wall.id)}
                <line
                    x1={wall.start.x}
                    y1={wall.start.y}
                    x2={wall.end.x}
                    y2={wall.end.y}
                    class="wall"
                    class:red={wall.red}
                    {@attach animator.wallAt(wall.id)}
                ></line>
            {/each}
            {#each going as wall (wall.id)}
                <line
                    x1={wall.start.x}
                    y1={wall.start.y}
                    x2={wall.end.x}
                    y2={wall.end.y}
                    class="wall"
                    {@attach animator.wallAt(wall.id)}
                ></line>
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
            <path d={outlinePath(chosen.province.spaces, 8)} class="mark under still"></path>
            <path d={outlinePath(chosen.province.spaces, 8)} class="mark still"></path>
        {/if}

        <g class="still">
            {#each guards as guard (guardKey(guard))}
                {@const { x, y } = centreOf(guard.spaceId)}
                <g
                    transform={`translate(${x} ${y})`}
                    opacity={ousted.has(guard.spaceId) ? 0.45 : undefined}
                >
                    <ellipse cx="3" cy="6" rx="31" ry="30" class="shade"></ellipse>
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
                    <circle r="40" class="hit"></circle>
                    {#if posted.has(space)}
                        <Shield color={colorOf(me)} ink={inkOf(me)} emblem={emblemAt(space)} />
                        <circle r="34" class="mark under"></circle>
                        <circle r="34" class="mark"></circle>
                    {/if}
                </g>
            {/each}
        {/if}

        {#if targets.length > 0}
            <g class="still">
                <path d={targetPath} class="mark under"></path>
                <path d={targetPath} class="mark"></path>
                {#if plan}
                    <path d={routePath(plan.route)} class="way under"></path>
                    <path d={routePath(plan.route)} class="way"></path>
                    <path d={routeWalls} class="ghost" class:red={plan.red}></path>
                {/if}
            </g>
            {#each elsewhere as point (point.id)}
                <g
                    transform={`translate(${point.x} ${point.y})`}
                    class="point other"
                    role="button"
                    tabindex="0"
                    aria-label={`Go by ${placeName(point.id)}`}
                    {...press(() => session.chooseWayThrough(point.id))}
                >
                    <circle r="44" class="hit"></circle>
                    <circle r="11" class="dot-under"></circle>
                    <circle r="8" class="dot"></circle>
                </g>
            {/each}
            {#each points as point (point.id)}
                {#if !elsewhere.some((other) => other.id === point.id)}
                    <g
                        transform={`translate(${point.x} ${point.y})`}
                        class="point"
                        class:quiet={plan !== undefined && point.id !== end}
                        role="button"
                        tabindex="0"
                        aria-label={`Stop at ${placeName(point.id)}`}
                        aria-pressed={point.id === end}
                        {...press(() => session.choosePoint(point.id))}
                    >
                        <circle r="46" class="hit"></circle>
                        <circle r="20" class="dot-under"></circle>
                        <circle r="15" class="dot"></circle>
                    </g>
                {/if}
            {/each}
        {/if}

        <g class="still" transform={`translate(${animator.alexander.x} ${animator.alexander.y})`}>
            <g {@attach animator.alexanderAt} class:leaving={plan !== undefined}>
                <Alexander />
            </g>
        </g>
        {#if plan && end !== undefined}
            {@const { x, y } = pointAt(end)}
            <g class="still" transform={`translate(${x} ${y})`}>
                <Alexander />
                <circle r="33" class="mark under"></circle>
                <circle r="33" class="mark"></circle>
            </g>
        {/if}

        <g class="still">
            {#each animator.payments as payment (payment.spaceId)}
                {@const { x, y } = centreOf(payment.spaceId)}
                <g transform={`translate(${x} ${y})`}>
                    <g {@attach animator.paymentAt(payment.spaceId)}>
                        <circle r="33" fill={colorOf(payment.playerId)}></circle>
                        <circle r="33" fill="none" stroke={SLIP} stroke-width="4"></circle>
                        <path
                            d={numberPath(`+${payment.value}`, 0, 0, 34)}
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

    .border {
        fill: none;
        stroke-width: 6;
        stroke-opacity: 0.85;
        stroke-linejoin: round;
    }

    /* A wall seen from above: dressed stones in a row, dark round the edge and at the joints. */
    .wall {
        fill: none;
        stroke: #21140e;
        stroke-width: 17;
        stroke-linecap: round;
    }

    .stones {
        fill: none;
        stroke: #8d7a69;
        stroke-width: 10;
        stroke-dasharray: 29.33 4;
        stroke-dashoffset: -2;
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

    /* Choices: cyan over a dark band. */
    .mark {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 5;
        stroke-linejoin: round;
    }

    .mark.under {
        stroke: #0d0806;
        stroke-opacity: 0.8;
        stroke-width: 9;
    }

    .way {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 6;
        stroke-linejoin: round;
        stroke-linecap: round;
    }

    .way.under {
        stroke: #0d0806;
        stroke-opacity: 0.85;
        stroke-width: 26;
    }

    .ghost {
        fill: none;
        stroke: var(--sx-mark);
        stroke-width: 15;
        stroke-linecap: round;
    }

    .ghost.red {
        stroke: #ff6a52;
    }

    .leaving {
        opacity: 0.55;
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
    }

    .dot-under {
        fill: #0d0806;
        fill-opacity: 0.85;
    }

    .point.quiet .dot {
        fill-opacity: 0.6;
    }

    .post:focus-visible .hit,
    .point:focus-visible .hit {
        stroke: var(--sx-mark);
        stroke-width: 5;
    }

    @media (hover: hover) {
        .land-target:hover {
            fill: rgb(94 240 255 / 0.12);
        }

        .point:hover .dot {
            fill: #ffffff;
        }

        .post:hover .hit {
            stroke: var(--sx-mark);
            stroke-width: 4;
        }
    }
</style>
