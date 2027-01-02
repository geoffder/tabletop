<script lang="ts">
    import dark from '$lib/images/walls/corner-dark.webp'
    import red from '$lib/images/walls/corner-red.webp'

    // Two lengths of wall meeting at a post, in the stone that is built with next.
    let { useRed = false }: { useRed?: boolean } = $props()
</script>

<img src={useRed ? red : dark} alt="" width="344" height="184" draggable="false" />

<style>
    img {
        display: block;
        width: var(--sx-wall, 82px);
        max-width: none;
        height: auto;
    }
</style>
