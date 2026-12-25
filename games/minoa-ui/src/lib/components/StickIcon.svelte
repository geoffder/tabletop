<script lang="ts">
    import { StickColor } from '@tabletop/minoa'
    import { shade, STICK_COLORS } from '$lib/board/sticks.js'

    // A stick as a small icon, seen a little from the front like the board's: a black wall, or a
    // coloured gate with its notch cut across its top.
    let { color, size = 18 }: { color: StickColor; size?: number } = $props()

    const base = $derived(STICK_COLORS[color])
    const gate = $derived(color !== StickColor.Black)
    // In a 24 × 12 box: the block's top from y 3 to 6, its front face below it to 10.5. A gate's
    // notch runs across the top between x 9.4 and 14.6, its round floor dipping half way down
    // the front.
    const TOP = 3
    const EDGE = 6
    const FOOT = 10.5
    const NOTCH = { from: 9.4, to: 14.6, dip: 2.2 }
    // A notch's round floor across from `to` back to `from`, or the other way, at height y: a
    // quadratic's control point lies twice as far below as the middle of its curve.
    const dip = (y: number, end: number) => `Q12 ${y + NOTCH.dip * 2} ${end} ${y}`
    const front = $derived(
        gate
            ? `M2 ${EDGE} L${NOTCH.from} ${EDGE} ${dip(EDGE, NOTCH.to)} L22 ${EDGE} L22 ${FOOT} L2 ${FOOT} Z`
            : `M2 ${EDGE} L22 ${EDGE} L22 ${FOOT} L2 ${FOOT} Z`
    )
    const tops = $derived(
        gate
            ? [
                  `M2 ${TOP} L${NOTCH.from} ${TOP} L${NOTCH.from} ${EDGE} L2 ${EDGE} Z`,
                  `M${NOTCH.to} ${TOP} L22 ${TOP} L22 ${EDGE} L${NOTCH.to} ${EDGE} Z`
              ]
            : [`M2 ${TOP} L22 ${TOP} L22 ${EDGE} L2 ${EDGE} Z`]
    )
    // The notch's floor, seen from its far edge to its near one.
    const channel = `M${NOTCH.to} ${TOP} ${dip(TOP, NOTCH.from)} L${NOTCH.from} ${EDGE} ${dip(EDGE, NOTCH.to)} Z`
</script>

<svg width={size * 2} height={size} viewBox="0 0 24 12" aria-hidden="true" class="stick-icon">
    <path d={front} fill={shade(base, -0.35)}></path>
    {#each tops as top (top)}
        <path d={top} fill={shade(base, 0.04)}></path>
    {/each}
    {#if gate}
        <path d={channel} fill={shade(base, -0.2)}></path>
    {/if}
</svg>

<style>
    .stick-icon {
        display: inline-block;
        flex-shrink: 0;
    }
</style>
