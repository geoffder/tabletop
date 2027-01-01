<script lang="ts">
    import { GiltDefs, HandTray } from '@tabletop/card-territory-ui'
    import ground from '$lib/images/tray-ground.webp'

    // Lapis (scripts/render-tray.py) in a gilt frame whose sides are swords, each run through a
    // heart, as the emblem's are.
    const uid = $props.id()
    const HEART =
        'M0 5.8 C-9 -0.4 -6 -6.6 -2.6 -5.7 C-1 -5.3 0 -3.6 0 -2.7 C0 -3.6 1 -5.3 2.6 -5.7 C6 -6.6 9 -0.4 0 5.8 Z'
    // How far down the tray the hearts are run through.
    const HEART_AT = 0.56
    // The swords are drawn in units of their own (`sword` below): the middle of the crossguard, its
    // reach either side, half the blade's breadth and the length of its point. The frame's lines
    // land on them, and its ground ends at them, so sword and rule are one border.
    const GUARD = 17.2
    const QUILLON = 9.4
    const HALF_BLADE = 2.9
    const POINT = 9
    // How far in from the tray's edges the frame's rule lies, and a finer one within it.
    const EDGE = 3.5
    const FINE = 3.5
    const scaleFor = (width: number) => (width > 700 ? 1.35 : 1)

    const star = (x: number, y: number, r: number) =>
        `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`

    // The frame between the swords. Its top rule curves down round each hilt into the crossguard;
    // its foot is drawn out of the points.
    function frameOf(width: number, height: number) {
        const scale = scaleFor(width)
        const side = 2.6 + QUILLON * scale
        const guard = 2 + GUARD * scale
        const reach = QUILLON * scale
        const bite = Math.hypot(reach, guard - EDGE)
        const turn = 13 * scale
        const point = height - EDGE - turn
        const [right, foot] = [width - side, height - EDGE]
        const top =
            `M${side + reach} ${guard} A${bite} ${bite} 0 0 0 ${side + bite} ${EDGE} ` +
            `H${right - bite} A${bite} ${bite} 0 0 0 ${right - reach} ${guard}`
        const bottom =
            `V${point} A${turn} ${turn} 0 0 1 ${right - turn} ${foot} ` +
            `H${side + turn} A${turn} ${turn} 0 0 1 ${side} ${point}`
        const inner = bite + FINE
        const land = HALF_BLADE * scale - 0.5
        const start = Math.sqrt(inner ** 2 - FINE ** 2)
        const drop = EDGE + Math.sqrt(inner ** 2 - land ** 2)
        const small = turn - FINE
        const taper = point - POINT * scale
        return {
            side,
            cusp: side + bite,
            long: (point - 2) / scale,
            ground: `${top} L${right} ${guard} ${bottom} V${guard} Z`,
            rule: `${top} M${right} ${point} ${bottom}`,
            fine:
                `M${side + land} ${drop} A${inner} ${inner} 0 0 0 ${side + start} ${EDGE + FINE} ` +
                `H${right - start} A${inner} ${inner} 0 0 0 ${right - land} ${drop} ` +
                `M${right - FINE} ${taper} V${point} A${small} ${small} 0 0 1 ${right - turn} ${foot - FINE} ` +
                `H${side + turn} A${small} ${small} 0 0 1 ${side + FINE} ${point} V${taper}`
        }
    }
</script>

<!-- A sword from its pommel at 0,0 to its point `long` to the right. -->
{#snippet sword(long: number, groove: number)}
    <path class="blade-shadow" d="M3 1.4 H17 V4.6 H{long - 9} L{long} 1.4 L{long - 9} 0 H3 Z"
    ></path>
    <path class="lit-face" d="M17 -3 L{long - 11} -2.6 Q{long - 5} -2.3 {long} 0 H17 Z"></path>
    <path class="dark-face" d="M17 3 L{long - 11} 2.6 Q{long - 5} 2.3 {long} 0 H17 Z"></path>
    <path class="fuller" d="M21 -0.85 H{groove - 6} L{groove} 0 L{groove - 6} 0.85 H21 Z"></path>
    <path class="glint" d="M21 -2.5 L{long - 12} -2.15"></path>
    <path class="hilt" d="M5 -1.5 Q10 -2.5 15 -1.7 V1.7 Q10 2.5 5 1.5 Z"></path>
    <path class="hilt-shade" d="M5 0 H15 V1.7 Q10 2.5 5 1.5 Z"></path>
    <path class="wire" d="M6.6 -1.9 l1.5 3.9 M9 -2.2 l1.6 4.4 M11.5 -2.2 l1.5 4.2"></path>
    <circle class="hilt" cx="3" cy="0" r="3"></circle>
    <circle class="boss" cx="3" cy="0" r="1.35"></circle>
    <path
        class="hilt"
        d="M15 -2.6 C15.4 -4.4 15 -5.8 15.6 -7 A2 2 0 1 1 19 -7.2 C18.8 -5.6 19.8 -4.2 20.4 -2.6 L21.4 0 L20.4 2.6 C19.8 4.2 18.8 5.6 19 7.2 A2 2 0 1 1 15.6 7 C15 5.8 15.4 4.4 15 2.6 Z"
    ></path>
    <path
        class="hilt-shade"
        d="M17.6 0 H21.4 L20.4 2.6 C19.8 4.2 18.8 5.6 19 7.2 A2 2 0 0 1 17.3 9.9 Z M17.6 0 H21.4 L20.4 -2.6 C19.8 -4.2 18.8 -5.6 19 -7.2 L17.6 -6 Z"
    ></path>
    <circle class="gem" cx="17.7" cy="0" r="1.7"></circle>
{/snippet}

<!-- A heart round a blade standing point down through 0,0, as the emblem draws it: the blade goes in
     at a slit below the heart's cleft, is lost inside, and comes out under it. -->
{#snippet pierced()}
    <g transform="scale(1.55)">
        <path class="heart" d={HEART}></path>
        <path
            class="heart-shade"
            d="M0 5.4 C-7.6 -0.2 -6 -4.6 -4.4 -5 C-4.6 -1.6 -2.4 2 0 3.2 C2.6 1.8 5.4 -1.6 5.6 -4.4 C6.6 -2.6 5.6 1.2 0 5.4 Z"
        ></path>
        <path class="heart-light" d="M2.2 -4.7 C3.6 -5.2 4.7 -4 4.5 -2.6"></path>
    </g>
    <path class="slit" d="M-4 0.8 L4 -1.6 Q2.6 1.6 -4 0.8 Z"></path>
    <path class="lit-face" d="M0 -10 H2.75 V-1.2 L0 -0.4 Z"></path>
    <path class="dark-face" d="M0 -10 H-2.75 V0.4 L0 -0.4 Z"></path>
    <path class="glint" d="M2.3 -10 V-1.4"></path>
{/snippet}

<HandTray>
    {#snippet children(width, height)}
        {@const scale = scaleFor(width)}
        {@const frame = frameOf(width, height)}
        <svg {width} {height} viewBox="0 0 {width} {height}">
            <GiltDefs id={uid} {ground} wide={384} tall={204} />
            <path d={frame.ground} fill="url(#{uid}-ground)"></path>
            <path d={frame.ground} fill="url(#{uid}-dusk)"></path>
            <path class="fine" d={frame.fine}></path>
            <path class="rule" d={frame.rule} stroke="url(#{uid}-foil)"></path>
            {#each [frame.cusp, width - frame.cusp] as x (x)}
                <path class="star" d={star(x, EDGE, 4)}></path>
            {/each}
            {#each [frame.side, width - frame.side] as x (x)}
                <g transform="translate({x} 2) rotate(90) scale({scale})"
                    >{@render sword(frame.long, (height * HEART_AT - 2) / scale - 13)}</g
                >
                <g transform="translate({x} {height * HEART_AT}) scale({scale})">
                    {@render pierced()}
                </g>
            {/each}
        </svg>
    {/snippet}
</HandTray>

<style>
    svg {
        display: block;
    }
    .rule,
    .fine {
        fill: none;
        stroke-width: 1.4;
    }
    .fine {
        stroke: rgb(214 181 104 / 0.4);
        stroke-width: 0.75;
    }
    .star {
        fill: rgb(214 181 104 / 0.85);
    }

    /* The gilt's own gold, a tone either side of it. */
    .lit-face {
        fill: #edcb74;
    }
    .dark-face {
        fill: #b98e3d;
    }
    .blade-shadow {
        fill: rgb(4 5 18 / 0.5);
    }
    .fuller {
        fill: #94702c;
    }
    .glint {
        fill: none;
        stroke: #fff1c4;
        stroke-width: 0.5;
    }
    .hilt {
        fill: #8ad0d1;
        stroke: #12132e;
        stroke-width: 0.7;
    }
    .hilt-shade {
        fill: #4c979f;
    }
    .wire {
        fill: none;
        stroke: #e3c06a;
        stroke-width: 0.75;
    }
    .boss {
        fill: #e3c06a;
    }
    .gem {
        fill: #e2452f;
        stroke: #12132e;
        stroke-width: 0.5;
    }
    .heart-shade {
        fill: #b22c22;
    }
    .heart-light {
        fill: none;
        stroke: #ff9d86;
        stroke-width: 0.8;
        stroke-linecap: round;
    }
    .heart {
        fill: #e2452f;
        stroke: #12132e;
        stroke-width: 0.9;
    }

    .slit {
        fill: #7d1a16;
    }
</style>
