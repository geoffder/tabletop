<script lang="ts">
    import { SEGMENTS, segmentColor, signName, SegmentColor } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'

    // The Star Wheel: twelve segments in the four colours, each colour's zodiac pyramid on its
    // segment. Tapping a segment moves the acting colour's pyramid there.
    let { interactive = false, size = 128 }: { interactive?: boolean; size?: number } = $props()

    const session = getGameSession()
    const FILLS: Record<SegmentColor, string> = {
        [SegmentColor.Red]: '#b8432f',
        [SegmentColor.Green]: '#3d8a4c',
        [SegmentColor.Yellow]: '#c9a227',
        [SegmentColor.Blue]: '#3a5fb0'
    }
    const segments = Array.from({ length: SEGMENTS }, (_, index) => index + 1)

    function arc(segment: number, inner: number, outer: number): string {
        const start = ((segment - 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const end = (segment / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        const point = (radius: number, angle: number) =>
            `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`
        return `M${point(inner, start)} L${point(outer, start)} A${outer} ${outer} 0 0 1 ${point(outer, end)} L${point(inner, end)} A${inner} ${inner} 0 0 0 ${point(inner, start)} Z`
    }

    function centreOf(segment: number, radius: number) {
        const angle = ((segment - 0.5) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
    }

    const markers = $derived(
        session.gameState.factions
            .filter((faction) => faction.zodiac !== undefined && faction.isActive())
            .map((faction, index) => ({ faction, index }))
    )
</script>

<svg class="wheel" viewBox="-52 -52 104 104" width={size} height={size} aria-label="Star Wheel">
    {#each segments as segment (segment)}
        {@const choosable = interactive && session.zodiacOptions.includes(segment)}
        {@const label = centreOf(segment, 36)}
        <path
            class="segment"
            class:choosable
            role="button"
            tabindex={choosable ? 0 : -1}
            aria-disabled={!choosable}
            aria-label={signName(segment)}
            d={arc(segment, 22, 50)}
            fill={FILLS[segmentColor(segment)]}
            onclick={() => session.moveZodiac(segment)}
            onkeydown={(event) => {
                if (event.key === 'Enter') session.moveZodiac(segment)
            }}
        ></path>
        <text x={label.x} y={label.y} dy="2.4" class="number">{segment}</text>
    {/each}
    <circle r="22" class="hub"></circle>
    {#each markers as { faction, index } (faction.id)}
        {@const at = centreOf(faction.zodiac ?? 1, 26 + (index % 3) * 0)}
        {@const nudge = (index - (markers.length - 1) / 2) * 3}
        <path
            d="M{at.x + nudge} {at.y - 5} L{at.x + nudge + 4} {at.y + 3} L{at.x + nudge - 4} {at.y +
                3} Z"
            fill={gnosticaPlayerColorPalette[faction.color]?.fill ?? faction.color}
            stroke="#111"
            stroke-width="0.8"
        ></path>
    {/each}
</svg>

<style>
    .wheel {
        display: inline-block;
        vertical-align: middle;
    }

    .segment {
        stroke: rgb(20 10 30 / 0.8);
        stroke-width: 0.8;
        opacity: 0.85;
        outline: none;
    }

    .segment.choosable {
        cursor: pointer;
        opacity: 1;
        stroke: var(--gn-mark);
        stroke-width: 1.4;
    }

    .hub {
        fill: var(--gn-panel);
        stroke: var(--gn-gold);
        stroke-width: 0.8;
    }

    .number {
        font-size: 7px;
        text-anchor: middle;
        fill: rgb(255 255 255 / 0.9);
        pointer-events: none;
    }
</style>
