<script lang="ts">
    import type { CourtFlights } from '$lib/animators/courtFlights.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PlayerCard from './PlayerCard.svelte'

    let { courts }: { courts: CourtFlights } = $props()

    const session = getGameSession()
</script>

<div class="flex flex-col gap-[14px] p-[3px] pb-[10px]">
    {#each session.gameState.turnManager.turnOrder as playerId (playerId)}
        <PlayerCard {playerId} {courts} />
    {/each}
</div>
