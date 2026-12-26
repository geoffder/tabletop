<script lang="ts">
    import {
        coloredSticksPerPlayer,
        type HydratedMinoaPlayerState as Player
    } from '@tabletop/minoa'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import LookIcon from './LookIcon.svelte'
    import cracked from '$lib/images/boards/dry-cracked.webp'

    // On a phone, a chip for each player above the turn row, in turn order, as their cards are:
    // their name, their gate with the sticks they have left, and their score's triangle, on a
    // plate of the board's earth rimmed in their colour, flooding with their water on their turn
    // as their card does; with partners, their side's colours along its foot. A press shows the
    // cards.
    let { onopen }: { onopen: () => void } = $props()

    const session = getGameSession()
    const gameState = $derived(session.gameState)
    const playing = $derived(session.cardState.activePlayerIds)
    const perPlayer = $derived(coloredSticksPerPlayer(gameState.players.length))
    const partnered = $derived(gameState.sides().some((side) => side.length > 1))
    const colorOf = (playerId: string) => session.colors.getPlayerBgColorValue(playerId)
    // With partners, a band along each chip's foot in its side's colours, the same on both
    // partners' chips, so the pairs match across the turn order.
    const teamBand = (playerId: string) => {
        const colors = gameState.sideOf(playerId).map(colorOf)
        const stops = colors.map((color, index) => {
            const [from, to] = [index / colors.length, (index + 1) / colors.length]
            return `${color} ${from * 100}% ${to * 100}%`
        })
        return `linear-gradient(90deg, ${stops.join(', ')})`
    }

    // A triangle point up, its corners rounded by its stroke's round joins, as on the cards.
    const TRIANGLE = 'M 0 -0.98 L 0.98 0.62 L -0.98 0.62 Z'

    const waterOf = (player: Player, depth: 'light' | 'deep') =>
        `var(--minoa-water-${player.sticks.toLowerCase()}-${depth})`
</script>

<div class="strip" style:--card-fill="{session.cardFill}s" style:--cracks="url('{cracked}')">
    {#each gameState.players as player (player.playerId)}
        {@const id = player.playerId}
        {@const left = gameState.supplyOf(id)}
        {@const score = gameState.scoreOf(id)}
        {@const partner = partnered
            ? gameState.sideOf(id).find((other) => other !== id)
            : undefined}
        <button
            type="button"
            class="chip"
            class:on-turn={playing.includes(id)}
            class:partnered={partner !== undefined}
            style:--player={colorOf(id)}
            style:--team={partner === undefined ? undefined : teamBand(id)}
            style:--water-light={waterOf(player, 'light')}
            style:--water-deep={waterOf(player, 'deep')}
            aria-label={`${session.getPlayerName(id)}${partner === undefined ? '' : `, partnered with ${session.getPlayerName(partner)}`}: ${left} of ${perPlayer} sticks left, ${score} triangles. Show the players`}
            onclick={onopen}
        >
            <span class="water" aria-hidden="true"></span>
            {#if partner !== undefined}<span class="team" aria-hidden="true"></span>{/if}
            <span class="name">{session.getPlayerName(id)}</span>
            <span class="counts" aria-hidden="true">
                <span class="left">
                    <LookIcon color={player.sticks} size={22} />
                    <b>{left}</b>
                </span>
                <svg class="triangle" viewBox="-1.1 -1.08 2.2 1.98">
                    <path class="halo" d={TRIANGLE}></path>
                    <path d={TRIANGLE}></path>
                    <text x="0" y="0.38" text-anchor="middle">{score}</text>
                </svg>
            </span>
        </button>
    {/each}
</div>

<style>
    .strip {
        display: flex;
        gap: clamp(4px, 1.6vw, 8px);
        padding: 8px clamp(6px, 2.5vw, 10px) 0;
    }

    /* Everything in a chip shrinks with it: four players leave each some 80 px on the narrowest
       phones. */
    .chip {
        container-type: inline-size;
        position: relative;
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
        padding: 3px clamp(4px, 6cqi, 7px) 4px;
        overflow: hidden;
        border: 2.5px solid var(--player);
        border-bottom-width: 5px;
        border-bottom-color: color-mix(in srgb, var(--player) 72%, black);
        border-radius: 7px;
        background:
            linear-gradient(rgb(221 214 199 / 0.7), rgb(221 214 199 / 0.7)),
            var(--cracks) 0 0 / 80px,
            var(--minoa-mat);
        box-shadow: 0 1px 3px rgb(30 30 35 / 0.25);
        color: var(--minoa-card-ink);
        text-align: left;
    }

    /* With partners: the foot of the rim in the side's colours. */
    .chip.partnered {
        padding-bottom: 9px;
        border-bottom-width: 2.5px;
    }

    .team {
        position: absolute;
        z-index: 1;
        inset: auto 0 0;
        height: 6px;
        background: var(--team);
        box-shadow: inset 0 1px 0 rgb(0 0 0 / 0.25);
    }

    /* The player's water, risen while it is their turn, over the same time as their card's. */
    .water {
        position: absolute;
        inset: 0;
        background: linear-gradient(var(--water-light), var(--water-deep) 160%);
        opacity: 0.82;
        transform: translateY(105%);
        transition: transform var(--card-fill, 0.3s) cubic-bezier(0.4, 0.1, 0.35, 1);
    }

    .on-turn .water {
        transform: translateY(18%);
    }

    .water::before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: 1.2px;
        background: rgb(255 255 255 / 0.8);
    }

    .name,
    .counts {
        position: relative;
    }

    .name {
        overflow: hidden;
        font-size: clamp(11px, 14cqi, 13px);
        font-weight: 600;
        line-height: 1.15;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .counts {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 2px;
    }

    .left {
        display: inline-flex;
        align-items: center;
        gap: clamp(1px, 3cqi, 3px);
        font-size: clamp(14px, 19cqi, 17px);
        line-height: 1;
    }

    .left :global(.look-icon) {
        flex-shrink: 0;
        filter: drop-shadow(0 0 0.6px var(--minoa-mat)) drop-shadow(0 0 0.6px var(--minoa-mat));
    }

    .triangle {
        flex-shrink: 0;
        width: clamp(27px, 36cqi, 32px);
        overflow: visible;
    }

    .triangle path {
        fill: color-mix(in srgb, var(--player) 48%, white);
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
        font-size: 0.78px;
        font-weight: 700;
        fill: var(--minoa-card-ink);
    }
</style>
