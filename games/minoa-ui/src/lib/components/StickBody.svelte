<script lang="ts">
    import type { StickLook } from '$lib/board/sticks.js'

    let { look }: { look: StickLook } = $props()
</script>

{#each look.faces as face, index (index)}
    <path d={face.d} fill={face.fill} class="face"></path>
{/each}
