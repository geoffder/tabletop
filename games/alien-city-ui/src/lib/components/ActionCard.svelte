<script lang="ts">
    import ActionPanel from './ActionPanel.svelte'
    import SupplyStrip from './SupplyStrip.svelte'
</script>

<!-- Straight on the table, with no panel round it: the prompt, and beside it, or under it on a
     phone, the structures left to build as tiles of their guilds' lots. -->
<div class="action-card">
    <div class="prompt"><ActionPanel /></div>
    <SupplyStrip />
</div>

<style>
    .action-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 2px 18px;
        margin: 0 8px 4px;
    }

    .prompt {
        flex: 1 1 300px;
        min-width: 0;
    }

    @media (max-width: 639px) {
        .action-card {
            flex-direction: column;
            align-items: stretch;
            margin: 0 4px 2px;
        }

        .prompt {
            flex: none;
        }
    }
</style>
