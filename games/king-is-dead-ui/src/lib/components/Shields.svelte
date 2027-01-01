<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import { FACTION_ADJECTIVES } from '$lib/model/describe.js'
    import ShieldIcon from './ShieldIcon.svelte'

    // A few followers in a line of text.
    let { factions, size = 17 }: { factions: readonly Faction[]; size?: number } = $props()

    const named = $derived(factions.map((faction) => FACTION_ADJECTIVES[faction]).join(', '))
</script>

<span class="shields" role="img" aria-label={named}>
    {#each factions as faction, index (index)}<ShieldIcon {faction} {size} />{/each}
</span>

<style>
    .shields {
        white-space: nowrap;
    }

    .shields :global(.shield-icon + .shield-icon) {
        margin-left: 1px;
    }
</style>
