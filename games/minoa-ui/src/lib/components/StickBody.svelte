<svelte:options namespace="svg" />

<script lang="ts">
    import type { StickLook } from '$lib/board/sticks.js'
    import LookImage from './LookImage.svelte'

    let { look }: { look: StickLook } = $props()
</script>

<LookImage look={look.body} />
