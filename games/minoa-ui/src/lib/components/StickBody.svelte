<script lang="ts">
    import type { StickLook } from '$lib/board/sticks.js'

    let { look }: { look: StickLook } = $props()
</script>

{#each look.faces as face, index (index)}
    <path d={face.d} fill={face.fill} class="face"></path>
{/each}
<path d={look.glint.d} stroke={look.glint.color} class="glint"></path>

<style>
    .glint {
        fill: none;
        stroke-width: 1.1;
        stroke-linecap: round;
        stroke-opacity: 0.85;
    }
</style>
