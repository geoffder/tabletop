<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import Shield from './Shield.svelte'

    let { faction, size = 18 }: { faction: Faction; size?: number } = $props()
</script>

<svg
    class="shield-icon"
    viewBox="-19 -22 38 44"
    style:height={`${size}px`}
    style:width={`${(size * 38) / 44}px`}
    aria-hidden="true"
>
    <Shield {faction} shadow={false} />
</svg>

<style>
    svg {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.22em;
    }
</style>
