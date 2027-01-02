<script module lang="ts">
    // Drawn in a box 128 units square about 0,0, as large as `SCALE` makes it on the map.
    const SCALE = 0.54
    const TAIL =
        'M-31 8C-40 4-50 10-51 22C-52 31-55 36-60 39C-50 42-42 36-40 27C-39 21-36 18-31 20Z'
    const FAR_LEGS =
        'M-22 14C-12 20-2 24 4 24C8 28 6 32 0 36C-2 40-2 44-1 47L5 52L-8 52L-8 46C-9 41-9 38-8 34' +
        'C-14 30-20 26-24 22ZM18 4C26 10 32 11 39 10L43 15C40 20 37 24 36 28L40 33L31 33L30 27' +
        'C31 23 33 20 34 17C26 19 18 18 12 14Z'
    const HORSE =
        'M26-42L29-53L34-44C40-40 46-32 51-25C52-20 49-17 45-18C41-19 38-21 34-22C31-16 31-10 32-4' +
        'C38-6 44-9 51-11L56-7C54-2 53 3 53 7L58 12L48 13L47 7C47 3 48 0 48-3C42 1 36 5 30 9' +
        'C26 15 18 18 9 19C3 20-1 22-3 25C-7 29-14 31-20 33C-21 38-20 42-18 46L-12 52L-25 52L-25 46' +
        'C-28 41-29 36-29 31C-35 26-38 18-36 9C-33 0-22-5-10-8C0-10 6-14 9-22C12-32 18-39 26-42Z'
    const MANE = 'M27-46C16-45 8-37 5-26C3-20 1-17-3-14C4-13 10-16 13-22C16-31 21-38 28-41Z'
    const CLOAK = 'M-5-38C-16-40-27-35-34-25C-39-18-46-17-53-19C-49-9-38-4-28-8C-20-11-14-13-7-16Z'
    const RIDER =
        'M-10-35C-7-40 1-40 4-36C8-32 12-29 16-27L23-29L24-24L16-21C11-22 7-24 4-27C4-22 3-18 2-15' +
        'C8-13 14-9 16-5C16 1 12 7 10 13L15 18L5 18L4 13C6 6 7 1 6-2C-1-3-8-6-11-11C-13-18-12-28-10-35Z'
    const HEAD = 'M-7-41C-10-47-7-54 0-54C6-54 8-50 8-46L10-43L7-38L0-37L-3-37Z'
    const CREST = 'M9-55C5-63-9-64-14-55C-17-49-18-45-24-42C-16-39-10-43-8-48C-6-54 1-56 7-53Z'
    const OUTLINE = [TAIL, FAR_LEGS, HORSE, MANE, CLOAK, RIDER, HEAD, CREST].join('')
    // Scratched through the glaze, as on a vase: his belt and the bridle, and the horse's eye.
    const SCRATCHES =
        'M33-42C34-35 37-28 42-22M36-31L24-26M-9-17C-5-14-2-14 2-16M33-8C28-4 24 0 22 7'
</script>

<!-- Alexander on black Bucephalus, about 0,0: a cut-out standing on the map, edged like the
     guards and the only piece that is not round. -->
<g transform={`translate(0.5 3) scale(${SCALE})`}>
    <path d={OUTLINE} class="shade" transform="translate(5 11)"></path>
    <path d={OUTLINE} class="side" transform="translate(0 6)"></path>
    <path d={OUTLINE} class="side"></path>
    <path d={OUTLINE} class="rim"></path>
    <path d={TAIL + FAR_LEGS} fill="#0d0807"></path>
    <path d={HORSE} class="horse"></path>
    <path d={MANE} fill="#0d0807" class="parted"></path>
    <path d={CLOAK} fill="#bb2a2c" class="parted"></path>
    <path d={RIDER} fill="#f3b934" class="parted"></path>
    <path d={HEAD} fill="#ffd869" class="parted"></path>
    <path d={CREST} fill="#bb2a2c" class="parted"></path>
    <path d={SCRATCHES} class="scratch"></path>
    <circle cx="37" cy="-35" r="1.7" fill="#f6ebd0"></circle>
</g>

<style>
    path {
        stroke-linejoin: round;
    }

    .shade {
        fill: #1a0f0a;
        stroke: #1a0f0a;
        stroke-width: 12;
        opacity: 0.3;
    }

    .side {
        fill: #1d0f0b;
        stroke: #1d0f0b;
        stroke-width: 14;
    }

    .rim {
        fill: #f6ebd0;
        stroke: #f6ebd0;
        stroke-width: 8;
    }

    .horse {
        fill: #2b1c17;
    }

    /* Parted from what it lies over by a line of the rim. */
    .parted {
        paint-order: stroke;
        stroke: #f6ebd0;
        stroke-width: 3.2;
    }

    .scratch {
        fill: none;
        stroke: #f6ebd0;
        stroke-width: 1.5;
        stroke-linecap: round;
    }
</style>
