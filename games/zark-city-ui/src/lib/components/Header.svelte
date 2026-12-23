<script lang="ts">
    import { TableHeader } from '@tabletop/card-territory-ui'
    import RulesGuide from './RulesGuide.svelte'
</script>

<TableHeader>
    {#snippet guide()}<RulesGuide />{/snippet}
</TableHeader>
