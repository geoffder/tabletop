<script lang="ts">
    import { INNER_LINES, StickColor } from '@tabletop/minoa'
    import { GameResult } from '@tabletop/common'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'
    import { holdTallest } from './holdTallest.js'
    import GameEndPanel from './GameEndPanel.svelte'
    import LookIcon from './LookIcon.svelte'
    import { friezePath } from './frieze.js'
    import { plateOutline, waterBody } from './cardOutline.js'
    import { TRIAL } from '$lib/board/trial.js'
    import cracked from '$lib/images/boards/dry-cracked.webp'

    const session = getGameSession()
    const uid = $props.id()

    // The ending takes the panel's place, so the height it holds keeps the board still.
    const ended = $derived(session.gameState.result !== undefined && !session.isViewingHistory)

    // On your turn, the pieces you may place: your gate on the edge, a wall inside, or both.
    const inner = new Set(INNER_LINES)
    const choices = $derived({
        gate: session.placements.some((line) => !inner.has(line)),
        wall: session.placements.some((line) => inner.has(line))
    })
    const prompting = $derived(session.canPlace && (choices.gate || choices.wall))
    const myColor = $derived(session.myColor as StickColor | undefined)

    // The water in the basin: yours on your turn, in your colour even as it drains after your
    // move; at the end, the winner's, none on a draw.
    const winner = $derived(
        session.gameState.result === GameResult.Win
            ? session.gameState.winningPlayerIds[0]
            : undefined
    )
    const flood = $derived.by(() => {
        if (ended) return winner === undefined ? undefined : session.gameState.sticksOf(winner)
        return prompting ? myColor : undefined
    })
    const waterColor = $derived(
        (ended && winner !== undefined
            ? session.gameState.sticksOf(winner)
            : myColor
        )?.toLowerCase()
    )

    // A frieze of running spirals along the fresco panel's top, inside its rim.
    const FRIEZE = 14
    // The basin: how far in the plate lies, and the rim's inner wall and front face, as
    // the player cards'.
    const INSET = 7
    const RIM = { wall: 4, face: 4 }
    const WATER = { below: 2, ripple: 1.4, ripples: 7 }
    const CRACKS = { tile: 110, level: TRIAL.dryLevel }

    const style = TRIAL.panels === 'fresco' ? 'fresco' : 'basin'
    let width = $state(0)
    let height = $state(0)
</script>

{#snippet piece(color: StickColor)}
    <span class="piece"><LookIcon {color} size={36} /></span>
{/snippet}

{#snippet content()}
    {#if ended}
        <GameEndPanel />
    {:else if prompting && myColor !== undefined}
        <span class="prompt">
            Place
            {#if choices.gate}
                {@render piece(myColor)} on the edge
            {/if}
            {#if choices.gate && choices.wall}or{/if}
            {#if choices.wall}
                {@render piece(StickColor.Black)} inside
            {/if}
        </span>
    {:else if session.lastEntry}
        <HistoryEntryLine entry={session.lastEntry} brief />
    {:else}
        <span>{session.isViewingHistory ? 'The game begins' : 'Waiting for turn'}</span>
    {/if}
{/snippet}

<!-- One row: the last move while you wait, the pieces you may place on your turn. -->
<div
    class="panel {style}"
    class:flooded={flood !== undefined}
    style:--water-light={waterColor && `var(--minoa-water-${waterColor}-light)`}
    style:--water-deep={waterColor && `var(--minoa-water-${waterColor}-deep)`}
    {@attach holdTallest}
    bind:clientWidth={width}
    bind:clientHeight={height}
>
    {#if style === 'fresco' && width > 0}
        <svg class="frieze" width={width - 16} height={FRIEZE} aria-hidden="true">
            <path d={friezePath(width - 16, FRIEZE)}></path>
        </svg>
    {:else if style === 'basin' && width > 0 && height > 0}
        <!-- As the player cards: a plate of the board's earth sunk in a raised rim of the walls'
             basalt, flooding with your water on your turn. -->
        {@const plate = plateOutline(INSET, width - INSET, INSET, height - INSET - RIM.face, 9)}
        <svg class="backdrop" {width} {height} aria-hidden="true">
            <defs>
                <pattern
                    id="{uid}-cracks"
                    patternUnits="userSpaceOnUse"
                    width={CRACKS.tile}
                    height={CRACKS.tile}
                >
                    <image href={cracked} width={CRACKS.tile} height={CRACKS.tile}></image>
                </pattern>
                <clipPath id="{uid}-plate"><path d={plate}></path></clipPath>
                <clipPath id="{uid}-wet">
                    <path d={plate} transform="translate(0 {RIM.wall})"></path>
                </clipPath>
                <linearGradient id="{uid}-rim" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" class="rim-light"></stop>
                    <stop offset="1" class="rim-dark"></stop>
                </linearGradient>
                <linearGradient
                    id="{uid}-water"
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    x2="0"
                    y1="0"
                    y2={height * 1.6}
                >
                    <stop offset="0" class="water-light"></stop>
                    <stop offset="1" class="water-deep"></stop>
                </linearGradient>
            </defs>
            <rect class="rim-face" {width} {height} rx="10"></rect>
            <rect {width} height={height - RIM.face} rx="10" fill="url(#{uid}-rim)"></rect>
            <path class="rim-wall" d={plate}></path>
            <g clip-path="url(#{uid}-plate)">
                <g transform="translate(0 {RIM.wall})">
                    <path class="earth" d={plate}></path>
                    <path d={plate} fill="url(#{uid}-cracks)" fill-opacity={CRACKS.level}></path>
                </g>
                <g clip-path="url(#{uid}-wet)">
                    <g
                        class="water-body"
                        style:transform="translateY({flood !== undefined
                            ? INSET + RIM.wall + WATER.below
                            : height + WATER.ripple * 2}px)"
                    >
                        <path d={waterBody(width, WATER)} fill="url(#{uid}-water)"></path>
                        <path class="water-surface" d={waterBody(width, WATER).split(' V')[0]}
                        ></path>
                    </g>
                </g>
            </g>
        </svg>
    {/if}
    <div class="body">{@render content()}</div>
</div>

<style>
    .panel {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 50px;
        padding: 6px 16px 10px;
        border-radius: 10px;
        text-align: center;
        font-size: 18px;
        letter-spacing: 0.02em;
        color: var(--minoa-ink);
    }

    .panel.fresco {
        border: 2px solid var(--minoa-terracotta);
        background: var(--minoa-panel);
        box-shadow: var(--minoa-panel-shadow);
    }

    .frieze {
        flex-shrink: 0;
        margin-bottom: 4px;
    }

    .frieze path {
        fill: none;
        stroke: var(--minoa-terracotta);
        stroke-width: 1.6;
        stroke-linecap: round;
    }

    /* The basin, built as the player cards are. */
    .panel.basin {
        --rim: var(--minoa-basalt);
        /* Quiet text dark enough to read on the earth and on any player's water, as the cards'. */
        --minoa-ink-quiet: #433f3a;
        min-height: 64px;
        padding: 12px 20px 16px;
        box-shadow: 0 2px 6px rgb(30 30 35 / 0.25);
    }

    .backdrop {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .rim-face {
        fill: color-mix(in srgb, var(--rim) 62%, black);
    }

    .rim-light {
        stop-color: color-mix(in srgb, var(--rim) 78%, white);
    }

    .rim-dark {
        stop-color: var(--rim);
    }

    .rim-wall {
        fill: color-mix(in srgb, var(--rim) 70%, black);
    }

    .earth {
        fill: var(--minoa-mat);
    }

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

    .flooded .piece {
        filter: drop-shadow(0 0 0.6px var(--minoa-mat)) drop-shadow(0 0 0.6px var(--minoa-mat));
    }

    .body {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 8px;
        width: 100%;
    }

    .prompt {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 8px;
    }

    .piece {
        display: inline-flex;
    }

    @media (max-width: 639px) {
        .panel {
            font-size: 16px;
            padding: 4px 10px 8px;
        }

        .panel.basin {
            padding: 10px 24px 14px;
            font-size: 15px;
        }

        .piece :global(.look-icon) {
            zoom: 0.8;
        }
    }
</style>
