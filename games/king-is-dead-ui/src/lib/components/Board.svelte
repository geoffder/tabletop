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
    import { FLEUR_PATH, shieldAt, TINCTURES } from '$lib/board/heraldry.js'
    import {
        BOARD,
        type Box,
        GROUNDS,
        LANDINGS,
        NAME_SCALE,
        namePlace,
        ORDER,
        orderPlace,
        rowBox,
        rowsOf,
        SUPPLY,
        supplyRow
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
    import Banner from './Banner.svelte'
    import Numeral from './Numeral.svelte'
    import Seal from './Seal.svelte'
    import Shield from './Shield.svelte'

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
    type RowChoice = {
        region: Region
        faction: Faction
        count: number
        follower: FollowerId
        ids: readonly FollowerId[]
        tap: Box
    }
    const rowChoices: RowChoice[] = $derived(
        REGIONS.flatMap((region) => {
            const rows = rowsOf(session.arrangement.followers[region])
            return rows.flatMap(({ faction, ids }, index): RowChoice[] => {
                const follower = ids.filter((id) => !session.lifted.has(id)).at(-1)
                if (!session.offers({ kind: 'follower', region, faction })) return []
                const box = rowBox(animator.places, ids)
                if (follower === undefined || box === undefined) return []
                const { muster, width } = GROUNDS[region]
                const above = index === 0 ? 24 : 2
                const beneath = index === rows.length - 1 ? 24 : 2
                return [
                    {
                        region,
                        faction,
                        count: ids.length,
                        follower,
                        ids: ids.filter((id) => !session.lifted.has(id)),
                        tap: {
                            x: muster.x - width / 2 - 14,
                            y: box.y - above,
                            width: width + 28,
                            height: box.height + above + beneath
                        }
                    }
                ]
            })
        })
    )
    // An edge of light behind every follower who may be chosen, as one path.
    const halos = $derived(
        rowChoices
            .flatMap(({ ids }) => ids.flatMap((id) => animator.places.get(id) ?? []))
            .map(shieldAt)
            .join('')
    )
    const supplyChoices = $derived(
        FACTIONS.filter((faction) => session.offers({ kind: 'supply', faction }))
    )
    const supplyCounts = $derived(
        FACTIONS.map((faction) => ({
            faction,
            count: session.arrangement.supply.filter((id) => factionOf(id) === faction).length
        }))
    )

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
                        fill-opacity="0.78"
                        {@attach animator.washAt(region)}
                    ></circle>
                </g>
                <path
                    d={REGION_PATHS[region]}
                    fill="none"
                    stroke={TINCTURES[outcome].dark}
                    stroke-width="16"
                    stroke-opacity="0.3"
                ></path>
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
            {@const decided = outcomes.has(region)}
            {@const name = namePlace(region, width, decided)}
            <path
                {d}
                transform={`translate(${name.x} ${name.y}) scale(${NAME_SCALE})`}
                fill={decided ? '#fbf3e0' : '#33231a'}
            ></path>
            {#if !decided}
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
            transform={`translate(${SUPPLY.middle.x} 58) scale(0.74)`}
            fill="#6a4c33"
        ></path>
        {#each supplyCounts as { faction, count } (faction)}
            {@const { y } = supplyRow(faction)}
            <g transform={`translate(${SUPPLY.count} ${y})`}>
                <Numeral value={count} fill={count === 0 ? '#a98f6c' : '#33231a'} />
            </g>
        {/each}

        {#if halos !== ''}
            <path class="halo-band" d={halos}></path>
            <path class="halo" d={halos}></path>
        {/if}
        {#each followers as { id, place, faction } (id)}
            <g transform={`translate(${place.x} ${place.y})`}>
                <g class="mover" {@attach animator.followerAt(id)}>
                    {#if session.lifted.has(id)}
                        <g transform="translate(0 -9)">
                            <g transform="scale(1.24)" class="lifted">
                                <path d="M-17-20H17V-3C17 9 9 16.5 0 20.5C-9 16.5-17 9-17-3Z"
                                ></path>
                            </g>
                            <Shield {faction} />
                        </g>
                    {:else}
                        <Shield {faction} />
                    {/if}
                </g>
            </g>
        {/each}

        {#each supplyChoices as faction (faction)}
            {@const { x, y } = supplyRow(faction)}
            {@render ring({ x: x - 7, y: y - 25, width: 234, height: 50 })}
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
                            <rect {...plate} rx="5" fill={TINCTURES[outcome].wash}></rect>
                            <g transform="translate(0 -15) scale(0.68)"><Banner {outcome} /></g>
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
                            fill={decided || region === contested ? '#fbf3e0' : '#33231a'}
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
            {#each rowChoices as { region, faction, count, follower, tap } (`${region}-${faction}`)}
                {@render target(
                    `Choose one of ${count} ${FACTION_ADJECTIVES[faction]} in ${REGION_NAMES[region]}`,
                    () => session.chooseFollower(region, follower),
                    tap
                )}
            {/each}
            {#each supplyChoices as faction (faction)}
                {@const { x, y } = supplyRow(faction)}
                {@render target(
                    `Choose ${FACTION_ADJECTIVES[faction]} from the supply`,
                    () => session.chooseSupply(faction),
                    { x: x - 12, y: y - 27, width: 246, height: 54 }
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
        stroke-width: 15;
    }

    .halo {
        stroke: var(--kd-mark);
        stroke-width: 11;
    }

    .lifted path {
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
