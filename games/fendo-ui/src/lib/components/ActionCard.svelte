<script lang="ts">
    import ActionPanel from './ActionPanel.svelte'
</script>

<div class="action-card fendo-panel"><ActionPanel /></div>

<style>
    /* A stick's black along its top, as the fences stand on the board. */
    .action-card {
        margin: 0 8px 3px;
        border-radius: 2px;
        border-top: 4px solid var(--fendo-stick);
    }
</style>
