<script lang="ts">
    import type { HydratedFendoPlayerState } from '@tabletop/fendo'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { colorName } from '$lib/history/entryText.js'
    import PawnIcon from './PawnIcon.svelte'

    let { playerState }: { playerState: HydratedFendoPlayerState } = $props()

    const session = getGameSession()

    const isActive = $derived(
        session.gameState.result === undefined &&
            session.gameState.activePlayerIds.includes(playerState.playerId)
    )
    const isWinner = $derived(
        session.gameState.result !== undefined &&
            session.gameState.winningPlayerIds.includes(playerState.playerId)
    )
    const color = $derived(playerState.color)
    const owned = $derived(session.gameState.territory()[color])
    const inHand = $derived(session.gameState.reserveOf(playerState.playerId).length)
    const spoken = $derived(
        `${colorName(color)}${isWinner ? ', winner' : isActive ? ', to play' : ''}: ${owned} squares closed, ${inHand} pawns in hand`
    )
</script>

<!-- A card of the cream lacquer edged in black. The player to move, and the winner, have an
     orange stick along its left edge. -->
<div class="card" class:marked={isActive || isWinner}>
    <span class="pawn"><PawnIcon {color} /></span>
    <span class="name truncate">{session.getPlayerName(playerState.playerId)}</span>
    <span class="sr-only">{spoken}</span>
    <span class="tally" aria-hidden="true">
        <span class="count">{owned}</span><span class="caption">squares</span>
        <span class="count quiet">{inHand}</span><span class="caption">in hand</span>
    </span>
</div>

<style>
    .card {
        position: relative;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 64px;
        margin-bottom: 4px;
        padding: 6px 12px 6px 14px;
        border-radius: 2px;
        background: var(--fendo-panel);
        color: var(--fendo-ink);
        box-shadow:
            inset 0 0 0 1px var(--fendo-stick),
            0 2px 8px rgb(0 0 0 / 0.45);
    }

    .card::before {
        content: '';
        position: absolute;
        left: 4px;
        top: 8px;
        bottom: 8px;
        width: 4px;
        border-radius: 1px;
        background: transparent;
        transition: background 0.2s;
    }

    .card.marked::before {
        background: var(--fendo-orange);
        box-shadow: 0 0 0 1px var(--fendo-orange-deep);
    }

    .pawn {
        flex-shrink: 0;
        width: 30px;
        height: 48px;
    }

    .name {
        min-width: 0;
        flex: 1;
        font-family: var(--fendo-display);
        font-size: 18px;
        font-weight: 600;
        letter-spacing: 0.04em;
        line-height: 1.2;
    }

    .tally {
        display: grid;
        grid-template-columns: max-content max-content;
        column-gap: 5px;
        row-gap: 2px;
        align-items: baseline;
    }

    .count {
        font-family: var(--fendo-text);
        font-variant-numeric: lining-nums tabular-nums;
        font-size: 22px;
        font-weight: 600;
        line-height: 1;
        text-align: right;
        /* A fixed slot for three figures, the most a count reaches (121 squares), so the
           captions stand still. */
        min-width: 3ch;
    }

    .count.quiet {
        font-size: 17px;
    }

    .caption {
        font-family: var(--fendo-display);
        font-size: 10.5px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--fendo-ink-quiet);
    }
</style>
