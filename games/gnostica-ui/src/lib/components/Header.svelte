<script lang="ts">
    import { TableHeader } from '@tabletop/card-territory-ui'
    import PowerGuide from './PowerGuide.svelte'
</script>

<TableHeader>
    {#snippet guide()}<PowerGuide />{/snippet}
</TableHeader>
