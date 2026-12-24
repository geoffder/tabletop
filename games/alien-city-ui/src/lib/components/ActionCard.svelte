<script lang="ts">
    import ActionPanel from './ActionPanel.svelte'
    import SupplyStrip from './SupplyStrip.svelte'
</script>

<!-- A panel of pale glazed ceramic: the prompt over the supply to build from. -->
<div class="action-card ac-panel">
    <ActionPanel />
    <SupplyStrip />
</div>

<style>
    .action-card {
        margin: 0 8px 4px;
        border-radius: 6px;
    }
</style>
