<script lang="ts">
    import { History } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction, describeStep } from '$lib/history/describe.js'
    import { zarkCityHistory } from '$lib/history/historyEntries.js'

    const session = getGameSession()
    const rules = $derived(zarkCityHistory(session.gameState.turn?.factionId))
</script>

<History
    {rules}
    describeAction={(action) => describeAction(action, (id) => session.factionLabel(id))}
    {describeStep}
    actionCoins={() => []}
/>
