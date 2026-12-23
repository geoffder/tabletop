<script lang="ts">
    import backUrl from '../images/card-back.webp'

    // A card's back inside an SVG, centred on 0,0 and upright.
    let { width, height }: { width: number; height: number } = $props()

    const uid = $props.id()
    const corner = $derived(Math.min(width, height) * 0.06)
</script>

<defs>
    <clipPath id="back-{uid}">
        <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner}></rect>
    </clipPath>
</defs>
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
