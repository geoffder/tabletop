<script module lang="ts">
    // Painted in the clay the glaze leaves bare: dolphins, a galley and strokes of swell.
    const DOLPHIN =
        'M-46 10 C-34 -14 -8 -24 16 -16 C26 -13 33 -7 38 -1 L52 2 C50 7 44 8 38 8 ' +
        'C26 15 12 13 2 9 C4 15 2 20 -4 23 C-7 17 -9 12 -12 9 C-24 7 -34 10 -40 18 ' +
        'C-42 24 -48 28 -56 28 C-53 23 -52 19 -51 15 C-55 13 -60 13 -65 15 C-60 7 -53 6 -46 10 Z ' +
        'M-2 -20 C-4 -30 -12 -36 -20 -37 C-17 -30 -18 -23 -16 -18 Z'
    const HULL =
        'M-92 6 C-60 18 40 18 74 4 C84 -2 88 -14 82 -26 C94 -20 98 -4 90 8 C80 26 60 32 40 32 ' +
        'L-62 32 C-76 32 -84 28 -88 20 L-112 22 L-90 12 Z'
    const OARS = Array.from({ length: 11 }, (_, index) => {
        const x = -56 + index * 11
        return `M${x} 26L${x - 9} 50`
    }).join('')
    const SWELL =
        'M0 0 C8 -9 18 -9 24 -1 C28 5 22 11 17 7 M34 0 C42 -9 52 -9 58 -1 C62 5 56 11 51 7 ' +
        'M68 0 C76 -9 86 -9 92 -1 C96 5 90 11 85 7'
    const SWELLS = [
        [48, 470],
        [150, 440],
        [560, 40],
        [500, 905],
        [640, 960],
        [770, 860],
        [10, 410]
    ] as const
</script>

{#each SWELLS as [x, y] (`${x}-${y}`)}
    <path d={SWELL} transform={`translate(${x} ${y})`} class="swell"></path>
{/each}
<path d={DOLPHIN} transform="translate(96 372) scale(0.9)" class="figure"></path>
<path d={DOLPHIN} transform="translate(196 505) scale(-0.72 0.72) rotate(-14)" class="figure"
></path>
<g transform="translate(640 872) scale(0.98)">
    <path d={HULL} class="figure"></path>
    <path d={OARS} class="oars"></path>
    <path d="M-4 12L-4 -70M-44 -58L36 -58" class="oars"></path>
    <path d="M-40 -55 C-46 -36 -42 -20 -36 -8 L28 -8 C36 -22 38 -38 32 -55 Z" class="figure"></path>
    <path d="M-26 -55L-24 -8M-4 -55L-4 -8M18 -55L16 -8" class="seam"></path>
</g>

<style>
    .figure {
        fill: #c06b37;
    }

    .oars {
        fill: none;
        stroke: #c06b37;
        stroke-width: 3.4;
        stroke-linecap: round;
    }

    .seam {
        fill: none;
        stroke: #1d1512;
        stroke-width: 2;
    }

    .swell {
        fill: none;
        stroke: #96502a;
        stroke-opacity: 0.6;
        stroke-width: 3;
        stroke-linecap: round;
    }
</style>
