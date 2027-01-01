<script lang="ts">
    import { BARE, CUBE, CUBE_PAINTS, type Figure, TINCTURES } from '$lib/board/heraldry.js'

    // A follower's cube about its own middle, for drawing inside an SVG. CubePaints holds the light.
    let { figure, shadow = true }: { figure: Figure; shadow?: boolean } = $props()

    const dark = $derived(figure === 'any' ? BARE.dark : TINCTURES[figure].dark)
    const glint = $derived(CUBE_PAINTS[figure].glint)
</script>

{#if shadow}
    <ellipse cx="4" cy="13.5" rx="26" ry="13" fill="url(#kd-cube-shadow)"></ellipse>
{/if}
<path d={CUBE.edge} fill={dark} stroke={dark} stroke-width="1.6" stroke-linejoin="round"></path>
<path d={CUBE.top} fill={`url(#kd-cube-${figure}-top)`}></path>
<path d={CUBE.left} fill={`url(#kd-cube-${figure}-left)`}></path>
<path d={CUBE.right} fill={`url(#kd-cube-${figure}-right)`}></path>
<g fill="none" stroke={glint} stroke-linecap="round">
    <path d="M-17.4-9.1L-2.4.5Q0 2 2.4.5L17.4-9.1" stroke-width="1.5" stroke-opacity="0.85"></path>
    <path d="M0 2.6V20.4" stroke-width="1.1" stroke-opacity="0.5"></path>
</g>
<path
    d="M-12-11.8L-1.6-18.4"
    stroke="#fff"
    stroke-opacity="0.5"
    stroke-width="2"
    stroke-linecap="round"
></path>
