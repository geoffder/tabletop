<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import Follower from './Follower.svelte'

    // A follower among words, as high as `size`.
    let { faction, size = 18 }: { faction: Faction; size?: number } = $props()
</script>

<svg
    class="follower-icon"
    viewBox="-20 -24 40 49"
    style:height={`${size}px`}
    style:width={`${(size * 40) / 49}px`}
    aria-hidden="true"
>
    <Follower figure={faction} shadow={false} />
</svg>

<style>
    svg {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.22em;
    }
</style>
