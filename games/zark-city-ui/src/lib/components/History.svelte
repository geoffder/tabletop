<script lang="ts">
    import { History } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction, describeStep } from '$lib/history/describe.js'

    const session = getGameSession()
</script>

<History
    rules={session.historyRules}
    describeAction={(action) => describeAction(action, (id) => session.factionLabel(id))}
    {describeStep}
    actionCoins={() => []}
/>
