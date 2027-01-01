<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import { FACTION_ADJECTIVES } from '$lib/model/describe.js'
    import FollowerIcon from './FollowerIcon.svelte'

    // A few followers in a line of text.
    let { factions, size = 17 }: { factions: readonly Faction[]; size?: number } = $props()

    const named = $derived(factions.map((faction) => FACTION_ADJECTIVES[faction]).join(', '))
</script>

<span class="followers" role="img" aria-label={named}>
    {#each factions as faction, index (index)}<FollowerIcon {faction} {size} />{/each}
</span>

<style>
    .followers {
        white-space: nowrap;
    }

    .followers :global(.follower-icon + .follower-icon) {
        margin-left: 2px;
    }
</style>
