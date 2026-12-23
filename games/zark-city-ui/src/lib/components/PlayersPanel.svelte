<script lang="ts">
    import { HAND_LIMIT } from '@tabletop/zark-city'
    import { PlayersPanel, pyramidPlayerColorPalette } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ZarkFace from './ZarkFace.svelte'

    // One card per colour in turn order: its hand and its stash, and, in the score's place (the
    // game has none), the card it showed for first place while that is still to be laid.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const factions = $derived(state.seats.map((factionId) => state.faction(factionId)))

    function starterToLay(factionId: number): number | undefined {
        const shown = state.faction(factionId).shown.at(-1)
        if (shown === undefined) return undefined
        return state.board.territories.some((territory) => territory.cardId === shown)
            ? undefined
            : shown
    }
</script>

<PlayersPanel
    {factions}
    handLimit={HAND_LIMIT}
    stashCount={(factionId, size) => state.board.stash(factionId, size).length}
    labelOf={(factionId) => session.factionLabel(factionId)}
    paletteOf={(color) => pyramidPlayerColorPalette[color]}
    isTurn={(factionId) => state.turn?.factionId === factionId && !state.result}
>
    {#snippet side(factionId: number)}
        {@const starter = starterToLay(factionId)}
        {#if starter !== undefined}
            <svg class="starter" viewBox="-22 -22 44 44" aria-label="Starting card">
                <ZarkFace cardId={starter} width={44} height={44} plain={true} dark={false} />
            </svg>
        {/if}
    {/snippet}
</PlayersPanel>

<style>
    .starter {
        width: 36px;
        height: 36px;
    }
</style>
