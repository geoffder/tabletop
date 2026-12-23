<script lang="ts">
    import { Facing, HAND_LIMIT, PyramidSize, signName } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { factionLabel } from '$lib/model/names.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'
    import { asPyramidColor, poseOfFacing } from '$lib/board/placement.js'
    import { lookBox, lookFor, type LookBox } from '@tabletop/card-territory-ui'
    import { LOOK_URLS } from '@tabletop/card-territory-ui'
    import { TILTED_VIEW } from '@tabletop/card-territory-ui'
    import type { PyramidColor } from '@tabletop/card-territory-ui'
    import { cardBackUrl as cardBack } from '@tabletop/card-territory-ui'
    import Swords from './Swords.svelte'
    import { zodiacGlyph } from '$lib/board/zodiac.js'
    import { fanOutline, type FanCard } from '@tabletop/card-territory-ui'

    // One card per colour in turn order: its score against the target, hand, stash and standing.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const factions = $derived(state.seats.map((factionId) => state.faction(factionId)))
    const teamed = $derived(
        new Set(state.factions.map((faction) => faction.team)).size < state.factions.length
    )
    const SIZES = [PyramidSize.Small, PyramidSize.Medium, PyramidSize.Large] as const

    // The stash's pyramids, standing, as the board draws them (its looks from the near side of
    // the table), on one baseline: each look's origin is its footprint's centre.
    // Screen pixels per pyramid unit.
    const STASH_SCALE = 0.46
    type StashPyramid = { size: PyramidSize; href: string; box: LookBox }
    function stashOf(color: PyramidColor) {
        const placed: StashPyramid[] = []
        let top = 0
        let bottom = 0
        for (const size of SIZES) {
            const look = lookFor(TILTED_VIEW, color, size, poseOfFacing(Facing.Up))
            const href = look && LOOK_URLS[look.name]
            if (!look || !href) continue
            const box = lookBox(look)
            placed.push({ size, href, box })
            top = Math.min(top, box.y)
            bottom = Math.max(bottom, box.y + box.height)
        }
        return { placed, top, height: bottom - top }
    }

    // The places of a full hand of six, fanned 12° apart: a card back in each place a card
    // fills, from the left, and an outline in each place left empty, so the fan and its count
    // keep their place as the hand empties.
    const FAN = Array.from(
        { length: HAND_LIMIT },
        (_, index) => (index - (HAND_LIMIT - 1) / 2) * 12
    )
    // A card back in the fan, standing on the fan's foot a pixel below its top, fanned from a
    // point 1.4 card heights below its top.
    const BACK: FanCard = { width: 24, height: 40.6, top: 1, pivot: 1.4 }
    // The empty places' outline for each hand size: only the edges fanned cards would show,
    // each place lying over the one before.
    const EMPTY = Array.from({ length: HAND_LIMIT + 1 }, (_, held) =>
        fanOutline(BACK, FAN.slice(held))
    )

    // How far above a stash slot's foot a pyramid's tip stands, in screen pixels: the look's box
    // reaches a little past the drawing (LOOK_PAD pyramid units).
    const LOOK_PAD = 2
    function tipHeight(box: LookBox, stashTop: number, stashHeight: number): number {
        return (stashTop + stashHeight - box.y - LOOK_PAD) * STASH_SCALE
    }
</script>

{#snippet track(score: number)}
    <div class="track" aria-hidden="true">
        <span class="fill" style:width="{(Math.min(score, state.target) / state.target) * 100}%"
        ></span>
        {#each { length: state.target - 1 } as _, index (index)}
            <span
                class="tick"
                class:won={index + 1 < score}
                style:left="{((index + 1) / state.target) * 100}%"
            ></span>
        {/each}
    </div>
{/snippet}

<div class="players">
    {#each factions as faction (faction.id)}
        {@const palette = gnosticaPlayerColorPalette[faction.color]}
        {@const stash = stashOf(asPyramidColor(faction.color))}
        {@const score = state.scoreOf(faction.id)}
        {@const turn = state.turn?.factionId === faction.id && !state.result}
        {@const challenge = state.challenge?.factionId === faction.id ? state.challenge : undefined}
        {@const empty = EMPTY[Math.min(faction.handCount, HAND_LIMIT)]}
        <div
            class="card"
            class:turn
            class:challenging={challenge !== undefined}
            class:out={faction.eliminated}
            style:--faction={palette?.fill}
            style:--faction-ink={palette?.text}
        >
            <div class="score-area">
                <div class="score" title="Score">
                    <span class="value">{score}</span><span class="of">/ {state.target}</span>
                </div>
            </div>
            <div class="title">
                <span class="name">{factionLabel(session, faction.id)}</span>
                {#if faction.zodiac !== undefined}<span class="aside sign" title="Zodiac"
                        ><svg viewBox="-12 -12 24 24" width="11" height="11" aria-hidden="true"
                            ><path d={zodiacGlyph(faction.zodiac)}></path></svg
                        >{signName(faction.zodiac)}</span
                    >{/if}
                {#if teamed}<span class="aside team">Team {faction.team + 1}</span>{/if}
                {#if faction.eliminated}<span class="aside gone-out">Out</span>{/if}
            </div>
            <div class="holdings">
                <span class="slot hand" title="Cards in hand">
                    <span
                        class="fan"
                        style:--back-width="{BACK.width}px"
                        style:--back-height="{BACK.height}px"
                        {@attach session.cardFlights.faction(faction.id)}
                    >
                        <svg
                            class="empty"
                            width={BACK.width}
                            height={BACK.top + BACK.height}
                            aria-hidden="true"
                        >
                            <path class="place" d={empty.fill}></path>
                            <path class="edge" d={empty.stroke}></path>
                        </svg>
                        {#each FAN.slice(0, faction.handCount) as turn, index (index)}
                            <span
                                class="back"
                                style:background-image="url({cardBack})"
                                style:rotate="{turn}deg"
                            ></span>
                        {/each}
                        <span class="chip">{faction.handCount}</span>
                    </span>
                </span>
                {#each stash.placed as pyramid (pyramid.size)}
                    {@const count = state.stash(faction.id, pyramid.size).length}
                    <span class="slot" class:gone={count === 0} title="Pyramids in the stash">
                        <span
                            class="pyramid"
                            style:translate="{(pyramid.box.x + pyramid.box.width / 2) *
                                STASH_SCALE}px 0"
                        >
                            <svg
                                width={pyramid.box.width * STASH_SCALE}
                                height={stash.height * STASH_SCALE}
                                viewBox="{pyramid.box.x} {stash.top} {pyramid.box
                                    .width} {stash.height}"
                                aria-hidden="true"
                            >
                                <image
                                    href={pyramid.href}
                                    x={pyramid.box.x}
                                    y={pyramid.box.y}
                                    width={pyramid.box.width}
                                    height={pyramid.box.height}
                                ></image>
                            </svg>
                        </span>
                        <span
                            class="chip"
                            style:bottom="{tipHeight(pyramid.box, stash.top, stash.height) - 9}px"
                            >{count}</span
                        >
                    </span>
                {/each}
            </div>
            <div class="foot">
                {@render track(score)}
                {#if challenge}
                    <div class="challenge" class:last={challenge.lastTurn}>
                        <Swords size={18} />
                        <span class="call"
                            >{challenge.lastTurn ? 'Challenge: last turn' : 'Challenge!'}</span
                        >
                        <span class="terms"
                            >{challenge.lastTurn
                                ? `${state.target} to win now, or out`
                                : `${state.target} to win next turn, or out`}</span
                        >
                    </div>
                {/if}
            </div>
        </div>
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    /* A plaque washed from its colour at the left into the panel, a ribbon of the colour down
       its left edge and a thin gold rule inside its edge, as a tarot card's frame. */
    .card {
        position: relative;
        display: grid;
        grid-template-columns: 1fr max-content;
        grid-template-areas:
            'title score'
            'holdings score'
            'foot foot';
        align-items: center;
        gap: 4px 14px;
        padding: 9px 12px 10px 18px;
        border-radius: 10px;
        background:
            linear-gradient(
                100deg,
                color-mix(in srgb, var(--faction) 34%, transparent) 0,
                color-mix(in srgb, var(--faction) 10%, transparent) 45%,
                transparent 80%
            ),
            var(--gn-panel);
        box-shadow: var(--gn-panel-shadow);
        border: 1px solid var(--gn-panel-edge);
        color: var(--gn-ink);
    }

    .card::before {
        content: '';
        position: absolute;
        inset: 3px;
        border: 1px solid var(--gn-panel-rule);
        border-radius: 7px;
        pointer-events: none;
    }

    .card::after {
        content: '';
        position: absolute;
        left: 3px;
        top: 3px;
        bottom: 3px;
        width: 6px;
        border-radius: 7px 0 0 7px;
        background: var(--faction);
        box-shadow: inset -1px 0 0 rgb(214 181 104 / 0.5);
    }

    .card.turn {
        border-color: var(--gn-gold);
        box-shadow:
            0 0 0 1px var(--gn-gold),
            0 0 14px rgb(214 181 104 / 0.35),
            var(--gn-panel-shadow);
    }

    .card.turn::before {
        border-color: rgb(214 181 104 / 0.55);
    }

    .card.out {
        opacity: 0.55;
    }

    .score-area {
        grid-area: score;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 5px;
    }

    .score {
        display: flex;
        align-items: baseline;
        white-space: nowrap;
    }

    .score .value {
        font-size: 34px;
        font-weight: 700;
        line-height: 1;
        color: var(--gn-gold);
        text-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
    }

    .score .of {
        margin-left: 4px;
        font-size: 14px;
        color: var(--gn-ink-quiet);
    }

    .title {
        grid-area: title;
        display: flex;
        align-items: baseline;
        gap: 10px;
        min-width: 0;
    }

    .holdings {
        grid-area: holdings;
    }

    .name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 16px;
        font-weight: 700;
    }

    .aside {
        font-size: 12px;
        color: var(--gn-ink-quiet);
        white-space: nowrap;
    }

    .team,
    .gone-out {
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    /* The hand close to the card's left edge, in a slot just wide enough for the fan and its
       count, then the three sizes in equal slots over the rest, each centred on its slot: a
       pyramid by its footprint, not by its shadow cast off to the right. */
    .holdings {
        display: grid;
        grid-template-columns: 81px repeat(3, 1fr);
        align-items: end;
        justify-items: center;
        margin-right: 6px;
    }

    /* Each slot as tall as the row, its piece standing at the foot and centred, its count in
       the same place in every slot: up at the row's top, just right of the centre line. */
    .slot {
        position: relative;
        align-self: stretch;
        justify-self: stretch;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding-top: 4px;
    }

    .pyramid {
        display: inline-flex;
    }

    /* The hand's slot holds the fan level with the large pyramid, centred on its height, with
       its leftmost card as far from the colour ribbon as the score's denominator is from the
       inner frame on the right. */
    .slot.hand {
        align-items: center;
        justify-content: flex-start;
        padding-left: 26px;
    }

    .slot.gone svg {
        opacity: 0.3;
    }

    /* A count on the corner of what it counts, as on the piles. */
    .chip {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: 18px;
        height: 18px;
        padding: 1px 4px 0;
        border-radius: 9px;
        background: var(--gn-panel);
        box-shadow:
            inset 0 0 0 1px var(--gn-panel-edge),
            0 1px 2px rgb(0 0 0 / 0.4);
        font-size: 11px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        color: var(--gn-ink);
    }

    /* By the pyramid's tip, whatever its size. */

    /* Card backs fanned from a point below them, the hand's way. The fanned cards drop at
       the sides, so the fan is lifted to centre what shows, not its middle card. */
    .fan {
        position: relative;
        isolation: isolate;
        width: var(--back-width);
        height: calc(var(--back-height) + 1px);
        translate: 0 -4px;
    }

    /* On the top right corner of the full fan's last card, wherever the hand has got to. */
    .fan .chip {
        z-index: 2;
        left: 35px;
        top: -2px;
    }

    /* Just right of a pyramid's tip, at the same distance whatever its size. */
    .slot .pyramid + .chip {
        left: calc(50% + 4px);
    }

    .back {
        position: absolute;
        z-index: 1;
        left: 0;
        bottom: 0;
        width: var(--back-width);
        height: var(--back-height);
        border-radius: 3px;
        background-size: cover;
        background-position: center;
        box-shadow:
            0 0 0 0.5px rgb(0 0 0 / 0.6),
            0 1px 2px rgb(0 0 0 / 0.5);
        transform-origin: 50% 140%;
    }

    /* The empty places: a faint outline under the cards, only its edges that fanned cards
       would show, and a faint shade over the places' joint shape. */
    .empty {
        position: absolute;
        z-index: 0;
        left: 0;
        top: 0;
        overflow: visible;
    }

    .empty .place {
        fill: rgb(0 0 0 / 0.12);
    }

    .empty .edge {
        fill: none;
        stroke: rgb(214 181 104 / 0.32);
        stroke-width: 1;
    }

    /* A pip for each point of the target, gold up to the score. */
    /* The score's bar, flush along the card's foot: a dark strip ruled in gold along its top,
       filled in gold up to the score, with a fine tick at each point of the target. */
    .track {
        position: relative;
        height: 7px;
        border-top: 1px solid rgb(214 181 104 / 0.4);
        background: rgb(0 0 0 / 0.38);
    }

    .fill {
        position: absolute;
        inset: 0 auto 0 0;
        background: linear-gradient(#f6dc96, #d6b568 55%, #a9843a);
        box-shadow: 0 0 8px rgb(240 200 110 / 0.6);
    }

    .tick {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 1px;
        background: rgb(214 181 104 / 0.22);
    }

    .tick.won {
        background: rgb(90 60 20 / 0.45);
    }

    /* A challenge is a big deal: the card burns at its edge and carries a banner. */
    .card.challenging {
        border-color: var(--gn-challenge);
        box-shadow:
            0 0 0 1px var(--gn-challenge),
            0 0 18px rgb(255 96 48 / 0.45),
            var(--gn-panel-shadow);
    }

    .card.challenging::after {
        background: linear-gradient(var(--faction) 55%, #d4471f);
    }

    .card.challenging::before {
        border-color: rgb(255 140 72 / 0.55);
    }

    /* What runs the card's whole width along its foot, over its frame and colour ribbon. */
    .foot {
        grid-area: foot;
        position: relative;
        z-index: 1;
        margin: 6px -12px -10px -18px;
        overflow: hidden;
        border-radius: 0 0 9px 9px;
    }

    /* The challenge as the card's own lower band, its top edge a bright rule. */
    .challenge {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px 7px 14px;
        border-top: 1px solid rgb(255 196 120 / 0.65);
        background: linear-gradient(100deg, #9e1f18, #d4471f 55%, #ea8a2c);
        color: #fff8ea;
    }

    .challenge.last {
        background: linear-gradient(100deg, #7d0f12, #c4161c 50%, #ef3b2a);
    }

    .challenge .call {
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        white-space: nowrap;
        text-shadow: 0 1px 2px rgb(0 0 0 / 0.4);
    }

    .challenge .terms {
        margin-left: auto;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
        opacity: 0.95;
    }

    .sign {
        display: inline-flex;
        align-items: center;
        gap: 3px;
    }

    .sign path {
        fill: none;
        stroke: currentColor;
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
</style>
