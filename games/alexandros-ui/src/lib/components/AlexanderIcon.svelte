<script lang="ts">
    import Alexander from './Alexander.svelte'

    // His piece, in a line of text.
    let { size = 28 }: { size?: number } = $props()
</script>

<svg class="alexander-icon" viewBox="-38 -37 76 76" width={size} height={size} aria-hidden="true"
    ><Alexander /></svg
>

<style>
    svg {
        display: inline-block;
        flex-shrink: 0;
        margin: 0 2px;
        vertical-align: -0.36em;
    }
</style>
