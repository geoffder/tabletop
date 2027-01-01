<script lang="ts">
    import { Faction, FACTIONS } from '@tabletop/king-is-dead'
    import { CREST, TINCTURES } from '$lib/board/heraldry.js'
    import Banner from './Banner.svelte'
    import Crest from './Crest.svelte'

    // What the pictures on the cards have in common, each sign beside its meaning.
    const uid = $props.id()
    const LEFT = -15.6
    const PART = 31.2 / FACTIONS.length
</script>

<ul>
    <li>
        <svg viewBox="-24 -26 48 52" aria-hidden="true">
            <path
                d="M-21 8C-20-2-10 0-2-1C8-3 21-1 21 9C21 20 10 23 0 23C-11 24-21 19-21 8Z"
                fill="#f0e2c0"
                stroke="#33231a"
                stroke-width="2"
            ></path>
            <g transform="translate(-9 10) scale(0.42)"><Crest faction={Faction.English} /></g>
            <path
                d="M10-6V-22M4-16L10-23L16-16"
                fill="none"
                stroke="#33231a"
                stroke-width="2.8"
                stroke-linecap="round"
                stroke-linejoin="round"
            ></path>
        </svg>
        <span>
            A shield on the land is already in that region. One above it comes from the supply, and
            an arrow up leads back to the supply.
        </span>
    </li>
    <li>
        <svg viewBox="-20 -24 40 49" aria-hidden="true">
            <clipPath id={uid}><path d={CREST.field}></path></clipPath>
            <path d={CREST.edge} fill="#fbf1d8" stroke="#3a2716" stroke-width="1.7"></path>
            <g clip-path={`url(#${uid})`}>
                {#each FACTIONS as faction, index (faction)}
                    <rect
                        x={LEFT + index * PART}
                        y="-20"
                        width={PART + 0.2}
                        height="42"
                        fill={TINCTURES[faction].field}
                    ></rect>
                {/each}
            </g>
        </svg>
        <span>A shield in several colours is a follower of any of those factions.</span>
    </li>
    <li>
        <svg viewBox="-44 -46 88 92" aria-hidden="true">
            <Banner outcome={Faction.Scottish} />
        </svg>
        <span>
            A banner marks a region its faction controls. The card works in a region next to one.
        </span>
    </li>
    <li>
        <svg viewBox="-22 -24 44 48" aria-hidden="true">
            <path
                d="M-19-4C-18-15-6-15 2-14C12-16 20-9 19 1C20 12 9 15 0 14C-10 16-20 10-19-4Z"
                fill="#f0e2c0"
                stroke="#33231a"
                stroke-width="2"
            ></path>
            <path
                d="M1-13Q-5-5 1 1T0 13"
                fill="none"
                stroke="#33231a"
                stroke-width="2.8"
                stroke-linecap="round"
                stroke-dasharray=".5 5"
            ></path>
        </svg>
        <span>
            A dotted border means the two regions must be neighbours. Separate islands can be any
            regions.
        </span>
    </li>
</ul>

<style>
    ul {
        display: grid;
        gap: 6px;
        margin: 2px 0 12px;
    }

    li {
        display: flex;
        gap: 10px;
        align-items: center;
        line-height: 1.28;
    }

    svg {
        flex-shrink: 0;
        width: 34px;
        height: 36px;
    }
</style>
