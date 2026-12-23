<script lang="ts">
    import backUrl from '../images/card-back.webp'
    import { cardRules } from '../board/cardRules.js'
    import { INK } from '../board/icons.js'
    import { BACK_EDGE, BACK_PAPER, type BackLook, EMBLEM_SHARE } from '../board/cardBacks.js'

    // A card's back inside an SVG, centred on 0,0 and upright: the tarot's, or white or black
    // with the title's emblem (board/cardBacks.ts), the white one in the title's design if it
    // has one (cardRules.backDesign).
    let {
        width,
        height,
        look = 'tarot',
        edged = true
    }: {
        width: number
        height: number
        look?: BackLook
        // Whether the design's ink edge is drawn here, or by the HTML round it (BackPicture).
        edged?: boolean
    } = $props()
    const emblem = $derived(look === 'tarot' ? undefined : cardRules.backEmblem)
    const design = $derived(look === 'light' ? cardRules.backDesign : undefined)
    const size = $derived(Math.min(width, height) * EMBLEM_SHARE)
    // One unit of line, a tarot card's width being 140.
    const unit = $derived(Math.min(width, height) / 140)
    // A black back's pale edge, as a dark face's.
    const edge = $derived(unit * 2.4)

    const uid = $props.id()
    const corner = $derived(Math.min(width, height) * 0.06)
    const left = $derived(-width / 2)
    const top = $derived(-height / 2)
    // Either side of the slash from the top right corner to the bottom left, through the middle.
    const above = $derived(`${left},${top} ${-left},${top} ${left},${-top}`)
    const below = $derived(`${-left},${top} ${-left},${-top} ${left},${-top}`)
    const ringPath = $derived.by(() => {
        const ring = design?.ring
        if (!ring) return ''
        const outer = size / 2
        const inner = outer * ring.inner
        const circle = (r: number) =>
            `M${-r} 0 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`
        return `${circle(outer)} ${circle(inner)}`
    })
</script>

<defs>
    <clipPath id="back-{uid}">
        <rect x={left} y={top} {width} {height} rx={corner}></rect>
    </clipPath>
    {#if design}
        <clipPath id="above-{uid}"><polygon points={above}></polygon></clipPath>
        <clipPath id="below-{uid}"><polygon points={below}></polygon></clipPath>
    {/if}
</defs>
{#if emblem && design}
    <g clip-path="url(#back-{uid})">
        {#if typeof design.fill === 'string'}
            <rect x={left} y={top} {width} {height} fill={design.fill}></rect>
        {:else}
            <polygon points={above} fill={design.fill[0]}></polygon>
            <polygon points={below} fill={design.fill[1]}></polygon>
        {/if}
    </g>
    <image href={emblem} x={-size / 2} y={-size / 2} width={size} height={size}></image>
    {#if design.ring}
        <path
            d={ringPath}
            fill-rule="evenodd"
            fill={design.ring.colors[0]}
            clip-path="url(#above-{uid})"
        ></path>
        <path
            d={ringPath}
            fill-rule="evenodd"
            fill={design.ring.colors[1]}
            clip-path="url(#below-{uid})"
        ></path>
    {/if}
    {#if design.ringLine}
        <circle r={size / 2} fill="none" stroke={INK} stroke-width={unit * 2.2}></circle>
        {#if design.ring}
            <circle
                r={(size / 2) * design.ring.inner}
                fill="none"
                stroke={INK}
                stroke-width={unit * 1.4}
            ></circle>
        {/if}
    {/if}
    {#if design.edgeLine && edged}
        {@const line = unit * design.edgeLine}
        <rect
            x={left + line / 2}
            y={top + line / 2}
            width={width - line}
            height={height - line}
            rx={Math.max(corner - line / 2, 1)}
            fill="none"
            stroke={INK}
            stroke-width={line}
        ></rect>
    {/if}
{:else if emblem && look !== 'tarot'}
    <rect x={left} y={top} {width} {height} rx={corner} fill={BACK_PAPER[look]}></rect>
    {#if look === 'dark'}
        <rect
            x={left + edge / 2}
            y={top + edge / 2}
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
        <image href={backUrl} x={left} y={top} {width} {height} preserveAspectRatio="xMidYMid slice"
        ></image>
    </g>
{/if}
{#if !design || !emblem}
    <rect
        x={left}
        y={top}
        {width}
        {height}
        rx={corner}
        fill="none"
        stroke="rgb(0 0 0 / 0.45)"
        stroke-width={Math.min(width, height) * 0.012}
    ></rect>
{/if}
