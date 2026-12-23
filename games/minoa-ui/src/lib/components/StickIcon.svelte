<script lang="ts">
    import { StickColor } from '@tabletop/minoa'
    import { shade, STICK_COLORS } from '$lib/board/sticks.js'

    // A stick as a small icon: a black bar, or a coloured piece's trapezoid, seen a little from
    // the front like the board's.
    let { color, size = 18 }: { color: StickColor; size?: number } = $props()

    const base = $derived(STICK_COLORS[color])
    const black = $derived(color === StickColor.Black)
    // The top face, then the front face below it, in a 24 × 12 box.
    const top = $derived(black ? 'M2 4 L22 4 L22 7 L2 7 Z' : 'M5 2.5 L19 2.5 L22 7 L2 7 Z')
    const front = $derived('M2 7 L22 7 L22 9.5 L2 9.5 Z')
</script>

<svg width={size * 2} height={size} viewBox="0 0 24 12" aria-hidden="true" class="stick-icon">
    <path d={front} fill={shade(base, -0.35)}></path>
    <path d={top} fill={shade(base, 0.04)}></path>
</svg>

<style>
    .stick-icon {
        display: inline-block;
        flex-shrink: 0;
    }
</style>
