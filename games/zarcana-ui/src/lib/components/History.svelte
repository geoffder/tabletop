<script lang="ts">
    import { History } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction, describeTurnStep } from '$lib/history/describe.js'
    import { zarcanaHistory } from '$lib/history/historyEntries.js'
    import { actionCoins } from '$lib/history/useCoins.js'

    const session = getGameSession()
    const rules = $derived(zarcanaHistory(session.gameState.turn?.factionId))
</script>

<History
    {rules}
    describeAction={(action) => describeAction(action, session.describer)}
    describeStep={(action, turn) => describeTurnStep(action, turn, session.describer)}
    {actionCoins}
/>
