<script lang="ts">
    import { DIGITS } from '$lib/board/mapPaths.js'

    // A number drawn from the lettering's outlines, its middle at 0,0. Text on the map would be laid
    // out again at every zoom, and not the same in every browser.
    let { value, scale = 1, fill }: { value: number; scale?: number; fill: string } = $props()

    const digits = $derived.by(() => {
        const glyphs = [...String(value)].flatMap((digit) => DIGITS[Number(digit)] ?? [])
        let x = -glyphs.reduce((sum, { width }) => sum + width, 0) / 2
        return glyphs.map(({ d, width }) => {
            const middle = x + width / 2
            x += width
            return { d, middle }
        })
    })
</script>

{#each digits as { d, middle }, index (index)}
    <path {d} {fill} transform={`scale(${scale}) translate(${middle} 0)`}></path>
{/each}
