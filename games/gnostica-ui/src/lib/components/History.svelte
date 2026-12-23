<script lang="ts">
    import { History } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction, describeStep } from '$lib/history/describe.js'
    import { GNOSTICA_HISTORY } from '$lib/history/historyEntries.js'
    import { describerOf } from '$lib/model/names.js'
    import { actionCoins } from '$lib/history/useCoins.js'

    const session = getGameSession()
    const names = $derived(describerOf(session))
</script>

<History
    rules={GNOSTICA_HISTORY}
    describeAction={(action) => describeAction(action, names)}
    describeStep={(action) => describeStep(action, names)}
    {actionCoins}
/>
