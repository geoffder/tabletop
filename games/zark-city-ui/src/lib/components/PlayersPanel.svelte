<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { PYRAMID_SIZES } from '@tabletop/card-territory'
    import { asPyramidColor, PyramidGlyph } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ZarkCard from './ZarkCard.svelte'

    // Each player: their hand's size, their pyramids left by size, and the card they showed for
    // first place while it is still to be laid.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const seats = $derived(state.seats.map((factionId) => state.faction(factionId)))
</script>

<div class="players">
    {#each seats as faction (faction.id)}
        {@const shown = faction.shown.at(-1)}
        <div class="player" class:turn={state.turn?.factionId === faction.id}>
            <div class="name"><PlayerName playerId={faction.playerId} /></div>
            <div class="row">
                <span title="Cards in hand">{faction.handCount} 🂠</span>
                {#each PYRAMID_SIZES as size (size)}
                    <span class="stash" title="In the stash">
                        <PyramidGlyph color={asPyramidColor(faction.color)} {size} />
                        {state.board.stash(faction.id, size).length}
                    </span>
                {/each}
                {#if shown !== undefined && !state.board.territories.some((t) => t.cardId === shown)}
                    <svg class="shown" viewBox="-30 -30 60 60" width="30" height="30">
                        <ZarkCard cardId={shown} width={60} height={60} minimal />
                    </svg>
                {/if}
            </div>
        </div>
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 6px;
        color: var(--zc-ink);
    }
    .player {
        border: 1px solid var(--zc-panel-edge);
        background: var(--zc-panel);
        border-radius: 10px;
        padding: 6px 10px;
    }
    .player.turn {
        border-color: var(--zc-gold);
        box-shadow: 0 0 0 1px var(--zc-gold);
    }
    .name {
        font-weight: 600;
    }
    .row {
        display: flex;
        gap: 10px;
        align-items: center;
        font-size: 14px;
    }
    .stash {
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }
    .shown {
        margin-left: auto;
    }
</style>
