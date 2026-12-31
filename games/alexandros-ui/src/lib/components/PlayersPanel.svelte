<script lang="ts">
    import type { ScoreAnimator } from '$lib/animators/scoreAnimator.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PlayerCard from './PlayerCard.svelte'

    let { scores }: { scores: ScoreAnimator } = $props()

    const session = getGameSession()
</script>

<div class="flex flex-col gap-[12px] p-[3px]">
    {#each session.gameState.turnManager.turnOrder as playerId (playerId)}
        <PlayerCard {playerId} {scores} />
    {/each}
</div>
