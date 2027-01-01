<script lang="ts">
    import {
        countFactions,
        type Faction,
        FACTIONS,
        factionOf,
        type FollowerId,
        INSTABILITY_LIMIT,
        outcomeFor,
        type Region,
        REGIONS,
        type Struggle,
        UNSTABLE
    } from '@tabletop/king-is-dead'
    import { assertExists } from '@tabletop/common'
    import type { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import { CREST, CUBE, FLEUR_PATH, TINCTURES } from '$lib/board/heraldry.js'
    import {
        BOARD,
        type Box,
        boxOf,
        groupsOf,
        grown,
        GROUNDS,
        LANDINGS,
        NAME_SCALE,
        namePlace,
        ORDER,
        orderPlace,
        SUPPLY,
        supplyPile
    } from '$lib/board/layout.js'
    import {
        BORDERS_PATH,
        FRANCE_PATH,
        LAND_PATH,
        NAME_LETTERING,
        REGION_PATHS,
        SUPPLY_LETTERING
    } from '$lib/board/mapPaths.js'
    import ground from '$lib/images/ground.webp'
    import { FACTION_ADJECTIVES, REGION_NAMES } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { trial } from '$lib/trial/pieces.svelte.js'
    import Banner from './Banner.svelte'
    import Follower from './Follower.svelte'
    import Numeral from './Numeral.svelte'
    import Seal from './Seal.svelte'

    let { animator }: { animator: BoardAnimator } = $props()

    const session = getGameSession()
    const uid = $props.id()

    const outcomes = $derived(
        new Map(animator.struggles.map(({ region, outcome }) => [region, outcome]))
    )
    const undecided = $derived(animator.undecided.filter((region) => !outcomes.has(region)))
    const order = $derived([
        ...animator.struggles.map((struggle) => ({ ...struggle, decided: true })),
        ...undecided.map((region) => ({ region, outcome: leaderIn(region), decided: false }))
    ])
    const contested = $derived(session.gameState.result ? undefined : undecided[0])
    const waiting = $derived(
        INSTABILITY_LIMIT - animator.struggles.filter(({ outcome }) => outcome === UNSTABLE).length
    )

    const marked = $derived(new Set([...animator.moving, ...session.lifted]))
    const followers = $derived(
        [...animator.places]
            .map(([id, place]) => ({ id, place, faction: factionOf(id) }))
            .toSorted((a, b) => Number(marked.has(a.id)) - Number(marked.has(b.id)) || a.id - b.id)
    )

    const choosing = $derived(session.choices.size > 0)
    const regionChoices = $derived(
        REGIONS.filter(
            (region) =>
                session.offers({ kind: 'region', region }) ||
                session.offers({ kind: 'place', region })
        )
    )
    const trading = $derived(
        [...session.choices.values()].some((choice) => choice.kind === 'place')
    )
    type GroupChoice = {
        region: Region
        faction: Faction
        count: number
        follower: FollowerId
        ids: readonly FollowerId[]
        tap: Box
    }
    const groupChoices: GroupChoice[] = $derived(
        REGIONS.flatMap((region) => {
            const groups = groupsOf(session.arrangement.followers[region]).flatMap((group) => {
                const box = boxOf(animator.places, group.ids)
                return box ? [{ ...group, box }] : []
            })
            const taps = grown(
                groups.map(({ box }) => box),
                22
            )
            return groups.flatMap(({ faction, ids }, index): GroupChoice[] => {
                if (!session.offers({ kind: 'follower', region, faction })) return []
                const free = ids.filter((id) => !session.lifted.has(id))
                const [follower, tap] = [free.at(-1), taps[index]]
                if (follower === undefined || tap === undefined) return []
                return [{ region, faction, count: ids.length, follower, ids: free, tap }]
            })
        })
    )
    // An edge of light behind every follower who may be chosen.
    const halos = $derived(
        groupChoices.flatMap(({ ids }) => ids.flatMap((id) => animator.places.get(id) ?? []))
    )
    const outline = $derived(trial.pieces === 'cubes' ? CUBE.edge : CREST.edge)
    const supplyChoices = $derived(
        FACTIONS.filter((faction) => session.offers({ kind: 'supply', faction }))
    )
    const supplyCounts = $derived(
        FACTIONS.map((faction) => ({
            faction,
            count: session.arrangement.supply.filter((id) => factionOf(id) === faction).length
        }))
    )

    function pileBox(faction: Faction): Box {
        return { x: supplyPile(faction).x - 36, y: 66, width: 72, height: 112 }
    }

    function leaderIn(region: Region): Struggle['outcome'] {
        return outcomeFor(countFactions(session.arrangement.followers[region]))
    }

    function placeOf(region: Region): number {
        const place = order.findIndex((entry) => entry.region === region)
        assertExists(order[place], 'Every region has its place in the order')
        return place + 1
    }

    function onkey(event: KeyboardEvent, press: () => void) {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        press()
    }

    function letGo(event: MouseEvent) {
        const target = event.target
        if (target instanceof Element && target.closest('[role="button"]')) return
        session.letGo()
    }
</script>

{#snippet target(label: string, press: () => void, box: Box, round = 10)}
    <rect
        class="target"
        role="button"
        tabindex="0"
        aria-label={label}
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={round}
        onclick={press}
        onkeydown={(event) => onkey(event, press)}
    ></rect>
{/snippet}

{#snippet ring(box: Box, round = 11)}
    <rect class="band" x={box.x} y={box.y} width={box.width} height={box.height} rx={round}></rect>
    <rect class="mark" x={box.x} y={box.y} width={box.width} height={box.height} rx={round}></rect>
{/snippet}

<!-- Undo lets go of a choice from the keyboard. -->
<div class="tap-off" role="presentation" onclick={letGo}>
    <svg
        class="board"
        viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
        width={BOARD.width}
        height={BOARD.height}
        role="group"
        aria-label="Map of Britain"
        {@attach animator.attach}
    >
        <defs>
            {#each REGIONS as region (region)}
                <clipPath id={`${uid}-${region}`}><path d={REGION_PATHS[region]}></path></clipPath>
            {/each}
        </defs>
        <image href={ground} width={BOARD.width} height={BOARD.height}></image>

        {#each animator.struggles as { region, outcome } (region)}
            {@const { muster } = GROUNDS[region]}
            <g clip-path={`url(#${uid}-${region})`}>
                <g transform={`translate(${muster.x} ${muster.y})`}>
                    <circle
                        class="mover"
                        r="330"
                        fill={TINCTURES[outcome].wash}
                        fill-opacity="0.66"
                        {@attach animator.washAt(region)}
                    ></circle>
                </g>
                <!-- The pigment gathers towards the edge, as it does on a map tinted by hand. -->
                <g
                    class="pooled"
                    stroke={TINCTURES[outcome].deep}
                    {@attach animator.edgeAt(region)}
                >
                    <path d={REGION_PATHS[region]} stroke-width="62" stroke-opacity="0.16"></path>
                    <path d={REGION_PATHS[region]} stroke-width="36" stroke-opacity="0.24"></path>
                    <path d={REGION_PATHS[region]} stroke-width="15" stroke-opacity="0.42"></path>
                </g>
            </g>
        {/each}

        <path class="border" d={BORDERS_PATH}></path>
        <path class="coast" d={LAND_PATH}></path>
        <path class="coast" d={FRANCE_PATH}></path>
        {#if contested}
            <g clip-path={`url(#${uid}-${contested})`}>
                <path d={REGION_PATHS[contested]} class="contested-edge"></path>
                <path d={REGION_PATHS[contested]} class="contested"></path>
            </g>
        {/if}

        {#each regionChoices as region (region)}
            <g clip-path={`url(#${uid}-${region})`}>
                <path d={REGION_PATHS[region]} class="region-band"></path>
                <path d={REGION_PATHS[region]} class="region-mark"></path>
            </g>
        {/each}

        {#each REGIONS as region (region)}
            {@const { seal } = GROUNDS[region]}
            {@const { d, width } = NAME_LETTERING[region]}
            {@const outcome = outcomes.get(region)}
            {@const name = namePlace(region, width, outcome !== undefined)}
            <path
                {d}
                transform={`translate(${name.x} ${name.y}) scale(${NAME_SCALE})`}
                fill={outcome ? TINCTURES[outcome].name : '#33231a'}
            ></path>
            {#if !outcome}
                <g transform={`translate(${seal.x} ${seal.y})`}>
                    <Seal
                        place={placeOf(region)}
                        leader={leaderIn(region)}
                        fixed={animator.negotiated.includes(region)}
                        contested={region === contested}
                    />
                </g>
            {/if}
        {/each}

        {#each animator.struggles as { region, outcome } (region)}
            {@const { muster } = GROUNDS[region]}
            <g
                transform={`translate(${muster.x} ${muster.y})`}
                role="img"
                aria-label={`${REGION_NAMES[region]}: ${outcome === UNSTABLE ? 'unstable' : `${FACTION_ADJECTIVES[outcome]} control`}`}
            >
                <g class="mover" {@attach animator.bannerAt(region)}><Banner {outcome} /></g>
            </g>
        {/each}

        {#each LANDINGS.slice(0, Math.max(0, waiting)) as { x, y }, index (index)}
            <g transform={`translate(${x} ${y})`}>
                <circle cx="1.5" cy="3" r="23" fill="#0d0c0f" fill-opacity="0.6"></circle>
                <circle r="23" fill={TINCTURES.unstable.field} stroke="#e6c471" stroke-width="2.6"
                ></circle>
                <path d={FLEUR_PATH} transform="scale(1.08)" fill="#e6c471"></path>
            </g>
        {/each}

        <path
            d={SUPPLY_LETTERING.d}
            transform={`translate(${SUPPLY.name.x} ${SUPPLY.name.y}) scale(0.74)`}
            fill="#6a4c33"
        ></path>
        {#each supplyCounts as { faction, count } (faction)}
            {@const { x, y } = supplyPile(faction)}
            <path class="gone" d={outline} transform={`translate(${x} ${y}) scale(1.05)`}></path>
            <g transform={`translate(${x} ${SUPPLY.count})`}>
                <Numeral value={count} fill={count === 0 ? '#a98f6c' : '#33231a'} />
            </g>
        {/each}

        {#each ['halo-band', 'halo'] as edge (edge)}
            {#each halos as { x, y, size } (`${x} ${y}`)}
                <path class={edge} d={outline} transform={`translate(${x} ${y}) scale(${size})`}
                ></path>
            {/each}
        {/each}
        {#each followers as { id, place, faction } (id)}
            <g transform={`translate(${place.x} ${place.y})`}>
                <g class="mover" {@attach animator.followerAt(id)}>
                    <g transform={`scale(${place.size})`}>
                        {#if session.lifted.has(id)}
                            <g transform="translate(0 -9)">
                                <path class="lifted" d={outline} transform="scale(1.24)"></path>
                                <Follower figure={faction} />
                            </g>
                        {:else}
                            <Follower figure={faction} shadow={!place.under || marked.has(id)} />
                        {/if}
                    </g>
                </g>
            </g>
        {/each}

        {#each supplyChoices as faction (faction)}
            {@render ring(pileBox(faction))}
        {/each}

        <g role="group" aria-label="Order of the struggles">
            {#each order as { region, outcome, decided }, slot (region)}
                {@const { x, y } = orderPlace(slot)}
                {@const plate = {
                    x: -ORDER.width / 2,
                    y: -ORDER.height / 2,
                    width: ORDER.width,
                    height: ORDER.height
                }}
                <g transform={`translate(${x} ${y})`}>
                    <g class="mover" {@attach animator.orderAt(region)}>
                        {#if decided}
                            <rect
                                {...plate}
                                rx="5"
                                fill={TINCTURES[outcome].wash}
                                fill-opacity="0.72"
                            ></rect>
                            <rect
                                x={plate.x + 4}
                                y={plate.y + 4}
                                width={plate.width - 8}
                                height={plate.height - 8}
                                rx="2"
                                fill="none"
                                stroke={TINCTURES[outcome].deep}
                                stroke-width="8"
                                stroke-opacity="0.35"
                            ></rect>
                            <g transform="translate(0 -14) scale(0.7)"><Banner {outcome} /></g>
                        {:else}
                            {#if region === contested}
                                <rect {...plate} rx="5" fill="#33231a"></rect>
                                <rect
                                    x={plate.x + 3}
                                    y={plate.y + 3}
                                    width={plate.width - 6}
                                    height={plate.height - 6}
                                    rx="3"
                                    fill="none"
                                    stroke="#f0cf78"
                                    stroke-width="2.4"
                                ></rect>
                            {/if}
                            <g transform="translate(0 -14) scale(1.18)">
                                <Seal
                                    place={slot + 1}
                                    leader={outcome}
                                    fixed={animator.negotiated.includes(region)}
                                    contested={region === contested}
                                />
                            </g>
                        {/if}
                        <path
                            d={NAME_LETTERING[region].d}
                            transform={`translate(0 37) scale(${Math.min(0.8, 98 / NAME_LETTERING[region].width)})`}
                            fill={decided
                                ? TINCTURES[outcome].name
                                : region === contested
                                  ? '#fbf3e0'
                                  : '#33231a'}
                        ></path>
                        {#if trading && regionChoices.includes(region)}
                            {@render ring({
                                x: plate.x + 2,
                                y: plate.y + 2,
                                width: plate.width - 4,
                                height: plate.height - 4
                            })}
                        {/if}
                    </g>
                </g>
            {/each}
        </g>

        {#if choosing}
            {#each regionChoices as region (region)}
                <path
                    class="target"
                    d={REGION_PATHS[region]}
                    role="button"
                    tabindex="0"
                    aria-label={`Choose ${REGION_NAMES[region]}`}
                    onclick={() => session.chooseRegion(region)}
                    onkeydown={(event) => onkey(event, () => session.chooseRegion(region))}
                ></path>
                {#if trading}
                    {@const slot = placeOf(region) - 1}
                    {@const { x, y } = orderPlace(slot)}
                    {@render target(
                        `Choose ${REGION_NAMES[region]}, struggle ${slot + 1}`,
                        () => session.chooseRegion(region),
                        {
                            x: x - ORDER.width / 2,
                            y: y - ORDER.height / 2,
                            width: ORDER.width,
                            height: ORDER.height
                        }
                    )}
                {/if}
            {/each}
            {#each groupChoices as { region, faction, count, follower, tap } (`${region}-${faction}`)}
                {@render target(
                    `Choose one of ${count} ${FACTION_ADJECTIVES[faction]} in ${REGION_NAMES[region]}`,
                    () => session.chooseFollower(region, follower),
                    tap
                )}
            {/each}
            {#each supplyChoices as faction (faction)}
                {@render target(
                    `Choose ${FACTION_ADJECTIVES[faction]} from the supply`,
                    () => session.chooseSupply(faction),
                    pileBox(faction)
                )}
            {/each}
        {/if}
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

    .board path,
    .board circle,
    .board rect,
    .board image {
        pointer-events: none;
    }

    .border {
        fill: none;
        stroke: #4a3423;
        stroke-width: 2.6;
        stroke-dasharray: 1 6.5;
        stroke-linecap: round;
    }

    .coast {
        fill: none;
        stroke: #33231a;
        stroke-width: 2.4;
        stroke-linejoin: round;
    }

    .contested-edge,
    .contested,
    .region-band,
    .region-mark {
        fill: none;
        stroke-linejoin: round;
    }

    .contested-edge {
        stroke: #33231a;
        stroke-width: 13;
    }

    .contested {
        stroke: #f0cf78;
        stroke-width: 8;
    }

    .region-band {
        stroke: rgb(10 20 24 / 0.8);
        stroke-width: 13;
    }

    .region-mark {
        fill: var(--kd-mark);
        fill-opacity: 0.16;
        stroke: var(--kd-mark);
        stroke-width: 8;
    }

    .band,
    .mark {
        fill: none;
    }

    .band {
        stroke: rgb(10 20 24 / 0.82);
        stroke-width: 6.5;
    }

    .mark {
        stroke: var(--kd-mark);
        stroke-width: 3;
    }

    .halo-band,
    .halo {
        fill: none;
        stroke-linejoin: round;
    }

    .halo-band {
        stroke: rgb(10 20 24 / 0.85);
        stroke-width: 14;
    }

    .halo {
        stroke: var(--kd-mark);
        stroke-width: 10;
    }

    .pooled {
        fill: none;
        stroke-linejoin: round;
    }

    .gone {
        fill: none;
        stroke: #a98f6c;
        stroke-width: 1.6;
        stroke-dasharray: 3 3;
    }

    .board .lifted {
        fill: var(--kd-mark);
        stroke: rgb(10 20 24 / 0.82);
        stroke-width: 2;
    }

    .board .target {
        fill: transparent;
        cursor: pointer;
        pointer-events: all;
    }

    .target:focus {
        outline: none;
    }

    .target:focus-visible {
        stroke: #fff;
        stroke-width: 4;
    }

    @media (hover: hover) {
        .target:hover {
            fill: rgb(94 240 255 / 0.14);
        }
    }
</style>
