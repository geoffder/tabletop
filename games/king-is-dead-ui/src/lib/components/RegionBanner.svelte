<script lang="ts">
    import type { Outcome } from '@tabletop/king-is-dead'
    import Banner from './Banner.svelte'

    // A region's banner at the size of an icon.
    let { outcome, size = 30 }: { outcome: Outcome; size?: number } = $props()
</script>

<svg
    viewBox="-43 -46 86 92"
    style:width={`${size}px`}
    style:height={`${size * 1.07}px`}
    aria-hidden="true"
>
    <Banner {outcome} />
</svg>

<style>
    svg {
        flex-shrink: 0;
    }
</style>
