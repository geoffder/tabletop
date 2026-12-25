<script lang="ts">
    import { coloredSticksPerPlayer } from '@tabletop/minoa'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import StickIcon from './StickIcon.svelte'
    import { friezePath } from './frieze.js'

    const session = getGameSession()
    const playing = $derived(session.gameState.activePlayerIds)
    const partnered = $derived(session.gameState.sides().some((side) => side.length > 1))
    const perPlayer = $derived(coloredSticksPerPlayer(session.gameState.players.length))

    // The double axe of Minoan Crete, a unit either side of its haft, on the card of the player
    // whose turn it is.
    const LABRYS =
        'M -0.08 -1 L 0.08 -1 L 0.08 1 L -0.08 1 Z M -0.12 -0.32 C -0.4 -0.62 -0.8 -0.7 -0.98 -0.62 C -0.86 -0.22 -0.86 0.22 -0.98 0.62 C -0.8 0.7 -0.4 0.62 -0.12 0.32 Z M 0.12 -0.32 C 0.4 -0.62 0.8 -0.7 0.98 -0.62 C 0.86 -0.22 0.86 0.22 0.98 0.62 C 0.8 0.7 0.4 0.62 0.12 0.32 Z'

    const FRIEZE = 12
    let widths = $state<number[]>([])

    function partnerOf(playerId: string): string | undefined {
        return session.gameState.sideOf(playerId).find((id) => id !== playerId)
    }
</script>

<div class="flex flex-col gap-3">
    {#each session.gameState.players as player, index (player.playerId)}
        {@const onTurn = playing.includes(player.playerId)}
        {@const left = session.gameState.supplyOf(player.playerId)}
        {@const partner = partnered ? partnerOf(player.playerId) : undefined}
        {@const width = widths[index] ?? 0}
        <div
            class="card"
            class:playing={onTurn}
            style:--player={session.colors.getPlayerBgColorValue(player.playerId)}
            style:--player-ink={session.colors.getPlayerTextColorValue(player.playerId)}
            bind:clientWidth={() => width, (value) => (widths[index] = value)}
        >
            <div class="band">
                {#if width > 0}
                    <svg width={width - 24} height={FRIEZE} aria-hidden="true">
                        <path d={friezePath(width - 24, FRIEZE)}></path>
                    </svg>
                {/if}
            </div>
            <div class="plaster">
                <div class="name-row">
                    <span class="name truncate">{session.getPlayerName(player.playerId)}</span>
                    {#if onTurn}
                        <svg class="labrys" viewBox="-1.05 -1.05 2.1 2.1" aria-label="to play">
                            <path d={LABRYS}></path>
                        </svg>
                    {/if}
                </div>

                <div class="rows">
                    <span class="count">{left}</span>
                    <span class="what">
                        <span class="icon"><StickIcon color={player.sticks} size={11} /></span>
                        {left === 1 ? 'stick' : 'sticks'} left of {perPlayer}
                    </span>

                    <span class="count">{session.gameState.scoreOf(player.playerId)}</span>
                    <span class="what">triangles scored</span>

                    {#if partner !== undefined}
                        <span class="count">{session.gameState.sideScoreOf(player.playerId)}</span>
                        <span class="what truncate">with {session.getPlayerName(partner)}</span>
                    {/if}
                </div>
            </div>
        </div>
    {/each}
</div>

<style>
    /* Lime plaster on a tile of the player's colour, a frieze of spirals across its top. */
    .card {
        padding: 0 6px 6px;
        border-radius: 10px;
        background: var(--player);
        box-shadow: 0 2px 6px rgb(70 45 15 / 0.25);
        color: var(--minoa-card-ink);
    }

    .band {
        display: flex;
        justify-content: center;
        padding: 5px 6px;
    }

    .band path {
        fill: none;
        stroke: var(--player-ink);
        stroke-opacity: 0.85;
        stroke-width: 1.5;
        stroke-linecap: round;
    }

    .plaster {
        padding: 8px 14px 10px;
        border-radius: 6px;
        background: var(--minoa-card);
    }

    .name-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .name {
        min-width: 0;
        font-size: 22px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: 0.02em;
    }

    .labrys {
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        margin-left: auto;
    }

    .labrys path {
        fill: var(--minoa-terracotta);
    }

    .rows {
        display: grid;
        grid-template-columns: 2ch max-content;
        column-gap: 8px;
        row-gap: 2px;
        margin-top: 4px;
        font-size: 15px;
    }

    .count {
        font-weight: 700;
        text-align: right;
        font-variant-numeric: tabular-nums;
    }

    .what {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        color: var(--minoa-card-quiet);
    }

    .icon {
        display: inline-flex;
    }

    @media (max-width: 639px) {
        .name {
            font-size: 19px;
        }

        .rows {
            font-size: 14px;
        }
    }
</style>
