<script lang="ts">
    import backUrl from '../images/card-back.webp'
    import { cardRules } from '../board/cardRules.js'
    import { BACK_EDGE, BACK_PAPER, type BackLook, EMBLEM_SHARE } from '../board/cardBacks.js'

    // A card's back inside an SVG, centred on 0,0 and upright: the tarot's, or white or black
    // with the title's emblem (board/cardBacks.ts).
    let {
        width,
        height,
        look = 'tarot'
    }: { width: number; height: number; look?: BackLook } = $props()
    const emblem = $derived(look === 'tarot' ? undefined : cardRules.backEmblem)
    const size = $derived(Math.min(width, height) * EMBLEM_SHARE)
    // A black back's pale edge, as a dark face's.
    const edge = $derived(Math.min(width, height) * 0.017)

    const uid = $props.id()
    const corner = $derived(Math.min(width, height) * 0.06)
</script>

<defs>
    <clipPath id="back-{uid}">
        <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner}></rect>
    </clipPath>
</defs>
{#if emblem && look !== 'tarot'}
    <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner} fill={BACK_PAPER[look]}
    ></rect>
    {#if look === 'dark'}
        <rect
            x={-width / 2 + edge / 2}
            y={-height / 2 + edge / 2}
            width={width - edge}
            height={height - edge}
            rx={Math.max(corner - edge / 2, 1)}
            fill="none"
            stroke={BACK_EDGE}
            stroke-width={edge}
        ></rect>
    {/if}
    <image href={emblem} x={-size / 2} y={-size / 2} width={size} height={size}></image>
{:else}
    <g clip-path="url(#back-{uid})">
        <image
            href={backUrl}
            x={-width / 2}
            y={-height / 2}
            {width}
            {height}
            preserveAspectRatio="xMidYMid slice"
        ></image>
    </g>
{/if}
<rect
    x={-width / 2}
    y={-height / 2}
    {width}
    {height}
    rx={corner}
    fill="none"
    stroke="rgb(0 0 0 / 0.45)"
    stroke-width={Math.min(width, height) * 0.012}
></rect>
