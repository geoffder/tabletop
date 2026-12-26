<script lang="ts">
    import { HAND_LIMIT } from '@tabletop/zark-city'
    import { PlayersPanel, pyramidPlayerColorPalette } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ZarkFace from './ZarkFace.svelte'

    // One card per colour in turn order: its hand and its stash, and, in the score's place (the
    // game has none), the starting card it has still to lay.
    let { onopen }: { onopen?: () => void } = $props()

    const session = getGameSession()
    const state = $derived(session.gameState)
    const factions = $derived(state.seats.map((factionId) => state.faction(factionId)))
</script>

<PlayersPanel
    {factions}
    {onopen}
    handLimit={HAND_LIMIT}
    stashCount={(factionId, size) => state.board.stash(factionId, size).length}
    labelOf={(factionId) => session.factionLabel(factionId)}
    paletteOf={(color) => pyramidPlayerColorPalette[color]}
    isTurn={(factionId) => state.turnFactionId === factionId && !state.result}
>
    {#snippet side(factionId: number)}
        {@const starter = state.faction(factionId).starter}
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
