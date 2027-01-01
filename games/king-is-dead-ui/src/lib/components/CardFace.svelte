<script lang="ts">
    import { type Card, isCunningCard } from '@tabletop/king-is-dead'
    import { type Figure, FLEUR_PATH } from '$lib/board/heraldry.js'
    import { CARD_PIGMENTS, PICTURES } from '$lib/board/pictures.js'
    import { CARD_NAMES } from '$lib/model/describe.js'
    import Follower from './Follower.svelte'

    // A card, or its back: what it does in a picture, and its name on the foot unless it is small.
    let { card, named = true }: { card?: Card; named?: boolean } = $props()

    const height = $derived(named ? 132 : 104)

    const picture = $derived(card && PICTURES[card])
    const pigment = $derived(card ? CARD_PIGMENTS[card] : '#7a2620')
    const name = $derived(card ? CARD_NAMES[card].replace(/ Support$/, '') : '')
    // A cunning action's name stands between two lilies.
    const nameRoom = $derived(card && isCunningCard(card) ? 61 : 87)
    const LAND = 'M-34 2Q-30-9-15-7Q-4-13 8-8Q24-12 31-3Q38 5 27 10Q12 15-4 12Q-26 16-34 2Z'
</script>

{#snippet row(figures: readonly Figure[], x: number, y: number, scale: number, step: number)}
    {#each figures as kind, index (index)}
        <g
            transform={`translate(${x + (index - (figures.length - 1) / 2) * step} ${y}) scale(${scale})`}
        >
            <Follower figure={kind} />
        </g>
    {/each}
{/snippet}

{#snippet arrow(x: number, y: number, turn: number, length = 15)}
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d={`M0 ${-length / 2}V${length / 2 - 4}`} class="shaft"></path>
        <path d={`M-5.5 ${length / 2 - 6}L0 ${length / 2 + 2}L5.5 ${length / 2 - 6}Z`} class="head"
        ></path>
    </g>
{/snippet}

<svg
    viewBox={`0 0 100 ${height}`}
    class="card"
    role="img"
    aria-label={card ? CARD_NAMES[card] : 'Card'}
>
    <rect
        x="1.5"
        y="1.5"
        width="97"
        height={height - 3}
        rx="8"
        fill={pigment}
        stroke="#2b1c10"
        stroke-width="3"
    ></rect>
    {#if picture === undefined || card === undefined}
        <rect
            x="8"
            y="8"
            width="84"
            height={height - 16}
            rx="4"
            fill="none"
            stroke="#e6c471"
            stroke-width="2"
        ></rect>
        <g transform={`translate(50 ${height / 2})`}>
            <path
                d={named ? 'M0-42L28 0L0 42L-28 0Z' : 'M0-34L30 0L0 34L-30 0Z'}
                fill="none"
                stroke="#e6c471"
                stroke-width="2"
            ></path>
            <path d={FLEUR_PATH} transform="translate(0 -2) scale(1.5)" fill="#e6c471"></path>
        </g>
    {:else}
        <rect
            x="6.5"
            y="6.5"
            width="87"
            height={named ? 95 : 91}
            rx="4"
            fill="#a7c5b6"
            stroke="#f3dfa6"
            stroke-width="2.6"
        ></rect>
        {#if picture.kind === 'arrive' && picture.leaving}
            <path d={LAND} transform="translate(50 84) scale(1.1 1)" class="land"></path>
            {@render row(picture.leaving, 28, 32, picture.leaving.length > 1 ? 0.5 : 0.68, 21)}
            {@render arrow(27, 61, 180, 20)}
            {@render row(picture.figures, 72, 32, picture.figures.length > 1 ? 0.5 : 0.68, 21)}
            {@render arrow(71, 61, 0, 20)}
        {:else if picture.kind === 'arrive'}
            <path d={LAND} transform="translate(50 86) scale(1.15 1)" class="land"></path>
            {@render row(
                picture.figures,
                50,
                35,
                picture.figures.length > 2 ? 0.66 : 0.9,
                picture.figures.length > 2 ? 28 : 40
            )}
            {@render arrow(50, 68, 0, 18)}
        {:else if picture.kind === 'swap'}
            {@const near = picture.bordering}
            <path
                d={LAND}
                transform={`translate(${near ? 29 : 27} 74) scale(${near ? 0.64 : 0.55} 0.66)`}
                class="land"
            ></path>
            <path
                d={LAND}
                transform={`translate(${near ? 71 : 73} 74) scale(${near ? 0.64 : 0.55} 0.66)`}
                class="land"
            ></path>
            {@render row(picture.figures, 27, 51, picture.figures.length > 1 ? 0.5 : 0.74, 21)}
            {@render row(picture.others, 73, 51, picture.others.length > 1 ? 0.5 : 0.74, 21)}
            <path d="M26 27Q50 7 70 21.5" class="shaft"></path>
            <path d="M67 15L75.5 27L61.5 26Z" class="head"></path>
            <path d="M74 86Q50 101 32 90" class="shaft"></path>
            <path d="M34.5 96.5L25.5 85.5L39 85.5Z" class="head"></path>
        {:else if picture.kind === 'march'}
            <path d={LAND} transform="translate(29 84) scale(0.64 0.8)" class="land"></path>
            <path d={LAND} transform="translate(71 84) scale(0.64 0.8)" class="land"></path>
            {@render row(picture.figures, 29, 48, 0.5, 21)}
            <path d="M54 46H74" class="shaft"></path>
            <path d="M72 39L86 46L72 53Z" class="head"></path>
        {:else if picture.kind === 'negotiate'}
            {#each [{ x: 29, place: '2', fixed: false }, { x: 71, place: '5', fixed: true }] as { x, place, fixed } (place)}
                <circle cx={x} cy="54" r="16.5" fill="#8d6c49" stroke="#3b2716" stroke-width="2.6"
                ></circle>
                <text {x} y="62.5" class="place">{place}</text>
                {#if fixed}
                    <circle
                        cx={x + 13}
                        cy="40"
                        r="9"
                        fill="#f7efdc"
                        stroke="#2b1c10"
                        stroke-width="2"
                    ></circle>
                    <rect x={x + 9} y="39" width="8" height="6.4" rx="1" fill="#2b1c10"></rect>
                    <path
                        d={`M${x + 10.4} 39v-2a2.6 2.6 0 0 1 5.2 0v2`}
                        fill="none"
                        stroke="#2b1c10"
                        stroke-width="1.7"
                    ></path>
                {/if}
            {/each}
            <path d="M27 31Q50 9 68 23" class="shaft"></path>
            <path d="M65 16.5L73 28L59.5 27Z" class="head"></path>
            <path d="M73 78Q50 99 32 85" class="shaft"></path>
            <path d="M35 91.5L27 80L40.5 81Z" class="head"></path>
        {:else if picture.kind === 'spy'}
            <rect
                x="31"
                y="40"
                width="38"
                height="50"
                rx="4"
                fill="#33313c"
                stroke="#2b1c10"
                stroke-width="2"
            ></rect>
            <rect x="35" y="44" width="30" height="34" rx="2" fill="#f3e7c9"></rect>
            <text x="50" y="71" class="place" fill="#2b1c10" style:fill="#2b1c10">?</text>
            <path
                d="M18 30Q50 2 82 30Q50 58 18 30Z"
                fill="#fbf3e0"
                stroke="#2b1c10"
                stroke-width="3"
            ></path>
            <circle cx="50" cy="29.5" r="11" fill="#3f7467" stroke="#2b1c10" stroke-width="2.4"
            ></circle>
            <circle cx="50" cy="29.5" r="4.6" fill="#2b1c10"></circle>
        {:else}
            <g transform="translate(50 52) scale(1.5)"><Follower figure="any" /></g>
            <text x="50" y="62" class="place" style:fill="#5d4630">?</text>
            <g transform="translate(50 54) rotate(38)">
                <path
                    d="M-3.4 4V-33L0-41L3.4-33V4Z"
                    fill="#dfe2e4"
                    stroke="#2b1c10"
                    stroke-width="2"
                ></path>
                <path d="M-12 4H12V9H-12Z" fill="#d9a93a" stroke="#2b1c10" stroke-width="2"></path>
                <path d="M-3 9H3V25H-3Z" fill="#7a2620" stroke="#2b1c10" stroke-width="2"></path>
                <circle cy="28" r="4.4" fill="#d9a93a" stroke="#2b1c10" stroke-width="2"></circle>
            </g>
        {/if}
        {#if named && isCunningCard(card)}
            {#each [12, 88] as x (x)}
                <path d={FLEUR_PATH} transform={`translate(${x} 116) scale(0.5)`} fill="#e6c471"
                ></path>
            {/each}
        {/if}
        {#if named}
            <text
                x="50"
                y="121.5"
                class="name"
                font-size={Math.min(21, (nameRoom * 2.18) / name.length)}
                textLength={name.length * 10.6 > nameRoom ? nameRoom : undefined}
                lengthAdjust="spacingAndGlyphs">{name}</text
            >
        {/if}
    {/if}
</svg>

<style>
    .card {
        display: block;
        width: 100%;
        height: 100%;
    }

    .land {
        fill: #f0e2c0;
        stroke: #4a3423;
        stroke-width: 2.2;
    }

    .shaft {
        fill: none;
        stroke: #2b1c10;
        stroke-width: 4.2;
        stroke-linecap: round;
    }

    .head {
        fill: #2b1c10;
    }

    .name,
    .place {
        font-family: var(--kd-gothic);
        text-anchor: middle;
    }

    .name {
        fill: #fbf3e0;
    }

    .place {
        fill: #fbf3e0;
        font-size: 26px;
    }
</style>
