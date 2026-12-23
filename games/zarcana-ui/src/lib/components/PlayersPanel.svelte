<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { PYRAMID_SIZES } from '@tabletop/card-territory'
    import { asPyramidColor, PyramidGlyph } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // Each player: their hand's size, their pyramids left in the stash by size, and what the
    // territories they alone hold score now.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const seats = $derived(state.seats.map((factionId) => state.faction(factionId)))
</script>

<div class="players">
    {#each seats as faction (faction.id)}
        <div class="player" class:turn={state.turn?.factionId === faction.id}>
            <div class="name">
                <PlayerName playerId={faction.playerId} />
                {#if state.finalRound?.callerId === faction.id}<span class="tag"
                        >called the end</span
                    >{/if}
            </div>
            <div class="row">
                <span class="cards" title="Cards in hand">{faction.handCount} 🂠</span>
                {#each PYRAMID_SIZES as size (size)}
                    <span class="stash" title="In the stash">
                        <PyramidGlyph color={asPyramidColor(faction.color)} {size} />
                        {state.board.stash(faction.id, size).length}
                    </span>
                {/each}
                <span class="score" title="Score now">{state.scoreOf(faction.id)}</span>
            </div>
        </div>
    {/each}
    <p class="note">
        {#if state.finalRound}
            The end is called: {state.finalRound.remaining.length} turn{state.finalRound.remaining
                .length === 1
                ? ''
                : 's'} left.
        {:else if state.reshuffled}
            The deck has been reshuffled: anyone may call the end.
        {:else}
            The end may be called once the deck has been reshuffled.
        {/if}
    </p>
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 6px;
        color: var(--ct-ink);
    }
    .player {
        border: 1px solid var(--ct-panel-edge);
        background: var(--ct-panel);
        border-radius: 10px;
        padding: 6px 10px;
    }
    .player.turn {
        border-color: var(--ct-gold);
        box-shadow: 0 0 0 1px var(--ct-gold);
    }
    .name {
        font-weight: 600;
        display: flex;
        gap: 6px;
        align-items: baseline;
    }
    .tag {
        font-size: 11px;
        color: var(--ct-gold);
        text-transform: uppercase;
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
    .score {
        margin-left: auto;
        font-size: 20px;
        color: var(--ct-gold);
    }
    .note {
        font-size: 12px;
        color: var(--ct-ink-quiet);
    }
</style>
