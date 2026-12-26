<script lang="ts">
    import {
        coloredSticksPerPlayer,
        type HydratedMinoaPlayerState as Player
    } from '@tabletop/minoa'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import LookIcon from './LookIcon.svelte'
    import { plateOutline } from './cardOutline.js'
    import { TRIAL } from '$lib/board/trial.js'
    import cracked from '$lib/images/boards/dry-cracked.webp'

    const session = getGameSession()
    const gameState = $derived(session.gameState)
    const playing = $derived(gameState.activePlayerIds)
    const partnered = $derived(gameState.sides().some((side) => side.length > 1))
    const perPlayer = $derived(coloredSticksPerPlayer(gameState.players.length))
    const uid = $props.id()

    // A triangle point up, its corners rounded by its stroke's round joins.
    const TRIANGLE = 'M 0 -0.98 L 0.98 0.62 L -0.98 0.62 Z'

    // The board's cracked earth, as its tile is drawn and as strongly.
    const CRACKS = { tile: 110, level: TRIAL.dryLevel }
    // How far in from the card's edge the plate lies.
    const INSET = 9
    // The player's colour stands up round the plate as a rim: how far its inner wall shows
    // below its far edge, and how tall its front face is along the card's foot.
    const RIM = { wall: 5, face: 5 }
    // The water on the plate of the player whose turn it is, and in their partner's basin on
    // others' cards: how far below the rim's wall its surface stands, and how far its ripples
    // rise and fall.
    const WATER = { below: 2, ripple: 1.6, ripples: 5 }
    // With a partner, a second basin along the card's foot holds their water, a bar of the rim
    // between it and the plate: the basin's height and the bar's.
    const PARTNER = { basin: 34, bar: 9 }

    // A body of water `width` wide, its rippling surface along y 0, its bottom far below.
    function waterBody(width: number): string {
        const step = width / WATER.ripples
        const ripples = Array.from(
            { length: WATER.ripples },
            (_, i) =>
                `q ${step / 4} ${i % 2 ? WATER.ripple : -WATER.ripple} ${step / 2} 0 t ${step / 2} 0`
        )
        return `M 0 0 ${ripples.join(' ')} V 400 H 0 Z`
    }

    // Each card's size, to draw its plate to.
    let sizes = $state<Record<string, { width: number; height: number }>>({})

    const playerOf = (playerId: string) =>
        gameState.players.find((player) => player.playerId === playerId) as Player
    const partnerOf = (playerId: string) =>
        partnered ? gameState.sideOf(playerId).find((id) => id !== playerId) : undefined
    const colorOf = (playerId: string) => session.colors.getPlayerBgColorValue(playerId)
    const waterOf = (player: Player, depth: 'light' | 'deep') =>
        `var(--minoa-water-${player.sticks.toLowerCase()}-${depth})`
</script>

{#snippet triangle(size: number, score?: number, label?: string, split?: string)}
    <!-- A scored triangle: a little sealed region, its basalt walls round its water; with a
         partner, half in each's water. -->
    <svg
        class="triangle"
        width={size}
        height={size * 0.9}
        viewBox="-1.1 -1.08 2.2 1.98"
        aria-hidden={label === undefined}
        aria-label={label}
    >
        <!-- A rim of the dry earth round it, to stand it off water of its own colour. -->
        <path class="halo" d={TRIANGLE}></path>
        {#if split === undefined}
            <path d={TRIANGLE}></path>
        {:else}
            <defs>
                <linearGradient id={split} x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0.5" style:stop-color="var(--player-water-deep)"></stop>
                    <stop offset="0.5" style:stop-color="var(--partner-water-deep)"></stop>
                </linearGradient>
            </defs>
            <path d={TRIANGLE} style:fill="url(#{split})"></path>
        {/if}
        {#if score !== undefined}
            <text x="0" y="0.38" text-anchor="middle">{score}</text>
        {/if}
    </svg>
{/snippet}

{#snippet water(
    full: boolean,
    top: number,
    size: { width: number; height: number },
    gradient: string
)}
    <!-- Water risen to just under the rim's wall from `top`, or drained away below the card. -->
    {@const surface = full ? top + WATER.below : size.height + WATER.ripple * 2}
    <g class="water-body" style:transform="translateY({surface}px)">
        <path d={waterBody(size.width)} fill="url(#{gradient})"></path>
        <path class="water-surface" d={waterBody(size.width).split(' V')[0]}></path>
    </g>
{/snippet}

{#snippet card(player: Player, index: number)}
    {@const id = player.playerId}
    {@const onTurn = playing.includes(id)}
    {@const left = gameState.supplyOf(id)}
    {@const score = gameState.scoreOf(id)}
    {@const partner = partnerOf(id)}
    {@const size = sizes[id] ?? { width: 0, height: 0 }}
    {@const cracksId = `minoa-card-cracks-${uid}-${index}`}
    {@const splitId = `minoa-card-split-${uid}-${index}`}
    {@const plateId = `minoa-card-plate-${uid}-${index}`}
    {@const rimId = `minoa-card-rim-${uid}-${index}`}
    {@const waterId = `minoa-card-water-${uid}-${index}`}
    {@const shared = partner === undefined ? 0 : PARTNER.basin + PARTNER.bar}
    <!-- The counts on a plate of the board's dried earth in a tile of the player's colour. -->
    <div
        class="ground"
        class:on-turn={onTurn}
        class:partnered={partner !== undefined}
        style:--player={colorOf(id)}
        style:--water-light={waterOf(player, 'light')}
        style:--water-deep={waterOf(player, 'deep')}
        style:--partner={partner === undefined ? undefined : colorOf(partner)}
        style:--partner-flood-light={partner === undefined
            ? undefined
            : waterOf(playerOf(partner), 'light')}
        style:--partner-flood-deep={partner === undefined
            ? undefined
            : waterOf(playerOf(partner), 'deep')}
        style:--inset="{INSET}px"
        style:--basin="{PARTNER.basin}px"
        style:--shared="{shared}px"
        bind:clientWidth={() => size.width, (width) => (sizes[id] = { ...size, width })}
        bind:clientHeight={() => size.height, (height) => (sizes[id] = { ...size, height })}
    >
        {#if size.width > 0 && size.height > 0}
            {@const floor = size.height - INSET - shared}
            {@const basinTop = size.height - INSET - PARTNER.basin}
            {@const basin =
                partner === undefined
                    ? ''
                    : plateOutline(
                          INSET,
                          size.width - INSET,
                          basinTop,
                          size.height - INSET,
                          index + 5
                      )}
            {@const main = plateOutline(INSET, size.width - INSET, INSET, floor, index)}
            <!-- The plate, and with a partner their basin, one sunk ground. -->
            {@const plate = [main, basin].join(' ')}
            {@const sunk = TRIAL.rim === 'raised' ? RIM.wall : 0}
            <svg class="backdrop" width={size.width} height={size.height} aria-hidden="true">
                <defs>
                    <pattern
                        id={cracksId}
                        patternUnits="userSpaceOnUse"
                        width={CRACKS.tile}
                        height={CRACKS.tile}
                    >
                        <image href={cracked} width={CRACKS.tile} height={CRACKS.tile}></image>
                    </pattern>
                    <clipPath id={plateId}><path d={plate}></path></clipPath>
                    <!-- The sunk ground of the plate and of the basin, below the rim's wall, that
                         water fills. -->
                    <clipPath id="{plateId}-wet">
                        <path d={main} transform="translate(0 {sunk})"></path>
                    </clipPath>
                    <clipPath id="{plateId}-basin-wet">
                        <path d={basin} transform="translate(0 {sunk})"></path>
                    </clipPath>
                    <linearGradient id={rimId} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" class="rim-light"></stop>
                        <stop offset="1" class="rim-dark"></stop>
                    </linearGradient>
                    <!-- The water lighter at its surface, deeper down, as the board's pools. -->
                    <linearGradient
                        id={waterId}
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2={size.height * 1.6}
                    >
                        <stop offset="0" class="water-light"></stop>
                        <stop offset="1" class="water-deep"></stop>
                    </linearGradient>
                    <linearGradient
                        id="{waterId}-partner"
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2={size.height * 1.6}
                    >
                        <stop offset="0" class="partner-flood-light"></stop>
                        <stop offset="1" class="partner-flood-deep"></stop>
                    </linearGradient>
                </defs>
                {#if TRIAL.rim === 'raised'}
                    <!-- The rim's face along the card's foot, its top over it lit from above,
                         and its inner wall down to the plate showing under its far edge. -->
                    <rect class="rim-face" width={size.width} height={size.height} rx="12"></rect>
                    <rect
                        width={size.width}
                        height={size.height - RIM.face}
                        rx="12"
                        fill="url(#{rimId})"
                    ></rect>
                    <path class="rim-wall" d={plate}></path>
                {:else}
                    <rect class="tile" width={size.width} height={size.height} rx="12"></rect>
                {/if}
                <g clip-path="url(#{plateId})">
                    <g style:transform="translateY({sunk}px)">
                        <path class="earth" d={plate}></path>
                        <path d={plate} fill="url(#{cracksId})" fill-opacity={CRACKS.level}></path>
                    </g>
                    <!-- The player's water on their plate on their turn, and their partner's in
                         its basin on the partner's. -->
                    <g clip-path="url(#{plateId}-wet)">
                        {@render water(onTurn, INSET + sunk, size, waterId)}
                    </g>
                    {#if partner !== undefined}
                        <g clip-path="url(#{plateId}-basin-wet)">
                            {@render water(
                                playing.includes(partner),
                                basinTop + sunk,
                                size,
                                `${waterId}-partner`
                            )}
                        </g>
                    {/if}
                </g>
            </svg>
        {/if}

        <div class="name-row">
            <span class="name truncate">{session.getPlayerName(id)}</span>
        </div>

        <div class="badged">
            <div class="stats">
                <span class="stat" aria-label="{left} of {perPlayer} sticks left">
                    <LookIcon color={player.sticks} size={34} />
                    <b>{left}</b><span class="of">/{perPlayer}</span>
                </span>
            </div>
            {@render triangle(58, score, `${score} triangles`)}
        </div>

        {#if partner !== undefined}
            <!-- The partner in their basin: their piece, their name, and the side's total. -->
            <div class="partner">
                <LookIcon color={playerOf(partner).sticks} size={26} />
                <span class="truncate">{session.getPlayerName(partner)}</span>
                <span class="together" aria-label="{gameState.sideScoreOf(id)} triangles together">
                    {@render triangle(15, undefined, undefined, `${splitId}-chip`)}
                    <b>{gameState.sideScoreOf(id)}</b> together
                </span>
            </div>
        {/if}
    </div>
{/snippet}

<div class="flex flex-col gap-3">
    {#each gameState.players as player, index (player.playerId)}
        {@render card(player, index)}
    {/each}
</div>

<style>
    /* The board's ground on the card: a plate of its dried earth on the player's colour. */
    .ground {
        --player-water-deep: color-mix(in srgb, var(--player) 48%, white);
        --partner-water-deep: color-mix(in srgb, var(--partner) 48%, white);
        /* Quiet text dark enough to read on the dry earth and on any player's water, 4.5:1. */
        --card-quiet: #433f3a;
        position: relative;
        padding: 16px 24px 18px;
        border-radius: 12px;
        color: var(--minoa-card-ink);
        box-shadow: 0 2px 6px rgb(30 30 35 / 0.25);
    }

    .ground > :not(.backdrop) {
        position: relative;
    }

    .backdrop {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .tile {
        fill: var(--player);
    }

    .earth {
        fill: var(--minoa-mat);
    }

    .rim-face {
        fill: color-mix(in srgb, var(--player) 62%, black);
    }

    .rim-light {
        stop-color: color-mix(in srgb, var(--player) 78%, white);
    }

    .rim-dark {
        stop-color: var(--player);
    }

    .rim-wall {
        fill: color-mix(in srgb, var(--player) 70%, black);
    }

    /* The water on the plate of the player whose turn it is, rising as their turn comes. */
    .water-light {
        stop-color: var(--water-light);
    }

    .water-deep {
        stop-color: var(--water-deep);
    }

    .water-body {
        fill-opacity: 0.82;
        transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.3, 1);
    }

    .water-surface {
        fill: none;
        stroke: white;
        stroke-opacity: 0.8;
        stroke-width: 1.2;
    }

    .name-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 28px;
    }

    .name {
        min-width: 0;
        font-size: 22px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: 0.02em;
    }

    .badged {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        margin-top: -4px;
    }

    .stats {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .stat {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        line-height: 1;
        font-variant-numeric: tabular-nums;
    }

    /* On water of its own colour, the piece rimmed with the dry earth, as the triangle is. */
    .on-turn .stat :global(.look-icon) {
        filter: drop-shadow(0 0 0.6px var(--minoa-mat)) drop-shadow(0 0 0.6px var(--minoa-mat));
    }

    .stat b {
        font-size: 28px;
        font-weight: 700;
    }

    .of {
        margin-left: -4px;
        align-self: flex-end;
        padding-bottom: 2px;
        font-size: 16px;
        font-weight: 600;
        color: var(--card-quiet);
    }

    .together {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 14px;
        color: var(--card-quiet);
    }

    .together b {
        color: var(--minoa-card-ink);
    }

    .triangle {
        flex-shrink: 0;
        overflow: visible;
    }

    .triangle path {
        fill: var(--player-water-deep);
        stroke: var(--minoa-basalt, #45454b);
        stroke-width: 0.16;
        stroke-linejoin: round;
    }

    .triangle path.halo {
        fill: none;
        stroke: var(--minoa-mat);
        stroke-width: 0.4;
    }

    .triangle text {
        font-size: 0.82px;
        font-weight: 700;
        fill: var(--minoa-card-ink);
    }

    .partnered {
        padding-bottom: calc(var(--shared) + 14px);
    }

    /* The partner in their basin along the card's foot. */
    .ground > .partner {
        position: absolute;
        right: calc(var(--inset) + 10px);
        bottom: var(--inset);
        left: calc(var(--inset) + 10px);
        display: flex;
        align-items: center;
        gap: 6px;
        height: var(--basin);
        padding-top: 5px;
        font-size: 15px;
        font-weight: 600;
    }

    .partner-flood-light {
        stop-color: var(--partner-flood-light);
    }

    .partner-flood-deep {
        stop-color: var(--partner-flood-deep);
    }

    .partner .together {
        margin-left: auto;
        font-weight: 400;
        white-space: nowrap;
    }

    @media (max-width: 639px) {
        .name {
            font-size: 19px;
        }
    }
</style>
