<script lang="ts">
    import { describeAction } from '$lib/history/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()
    const nameOf = (factionId: number) => session.factionName(factionId)
    const lines = $derived(
        session.actions
            .flatMap((action) => {
                const text = describeAction(action, nameOf)
                return text === undefined ? [] : [{ id: action.id, text }]
            })
            .toReversed()
    )
</script>

<ol class="history">
    {#each lines as line (line.id)}
        <li>{line.text}</li>
    {/each}
</ol>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 4px;
        color: var(--ct-ink);
        font-size: 13px;
        padding: 6px 8px;
        background: var(--ct-panel);
        border: 1px solid var(--ct-panel-edge);
        border-radius: 10px;
        max-height: 70vh;
        overflow-y: auto;
    }
    li {
        border-bottom: 1px solid var(--ct-panel-rule);
        padding-bottom: 3px;
    }
</style>
