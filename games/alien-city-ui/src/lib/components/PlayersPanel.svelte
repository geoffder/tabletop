<script lang="ts">
    import { untrack } from 'svelte'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { ScoresheetAnimator } from '$lib/animators/scoresheetAnimator.svelte.js'
    import PlayerTray from './PlayerTray.svelte'
    import { leadOf } from './lead.js'

    const session = getGameSession()

    // A scoresheet for each builder, their totals tallying as a move lands, so the leader's card
    // shows the lead as the totals stand.
    const sheets = untrack(() =>
        session.gameState.players.map(({ playerId }) => ({
            playerId,
            sheet: new ScoresheetAnimator(session, () => playerId)
        }))
    )
    const totals = $derived(sheets.map(({ sheet }) => sheet.counted ?? sheet.score.total))
</script>

<div class="flex flex-col gap-3">
    {#each sheets as { playerId, sheet }, index (playerId)}
        {@const playerState = session.gameState.getPlayerState(playerId)}
        <PlayerTray {playerState} {sheet} lead={leadOf(totals, index)} />
    {/each}
</div>
