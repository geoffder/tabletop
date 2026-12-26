<script lang="ts">
    import { HAND_LIMIT, signName } from '@tabletop/gnostica'
    import { PlayersPanel, pyramidPlayerColorPalette } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Swords from './Swords.svelte'
    import { zodiacGlyph } from '$lib/board/zodiac.js'

    // One card per colour in turn order: its score against the target, hand, stash and standing,
    // its zodiac sign and team beside its name, and a challenge along its foot.
    let { onopen }: { onopen?: () => void } = $props()

    const session = getGameSession()
    const state = $derived(session.gameState)
    const factions = $derived(state.seats.map((factionId) => state.faction(factionId)))
</script>

<PlayersPanel
    {factions}
    {onopen}
    handLimit={HAND_LIMIT}
    target={state.target}
    scoreOf={(factionId) => state.scoreOf(factionId)}
    stashCount={(factionId, size) => state.stash(factionId, size).length}
    labelOf={(factionId) => session.factionLabel(factionId)}
    paletteOf={(color) => pyramidPlayerColorPalette[color]}
    isTurn={(factionId) => state.turnFactionId === factionId && !state.result}
    isOut={(factionId) => state.faction(factionId).eliminated === true}
    isAlert={(factionId) => state.challenge?.factionId === factionId}
>
    {#snippet asides(factionId: number)}
        {@const faction = state.faction(factionId)}
        {#if faction.zodiac !== undefined}<span class="aside sign" title="Zodiac"
                ><svg viewBox="-12 -12 24 24" width="11" height="11" aria-hidden="true"
                    ><path d={zodiacGlyph(faction.zodiac)}></path></svg
                >{signName(faction.zodiac)}</span
            >{/if}
        {#if state.teamed}<span class="aside caps">Team {faction.team + 1}</span>{/if}
        {#if faction.eliminated}<span class="aside caps">Out</span>{/if}
    {/snippet}
    {#snippet mark(factionId: number)}
        {#if state.challenge?.factionId === factionId}
            <span class="crossed"><Swords size={18} /></span>
        {/if}
    {/snippet}
    {#snippet foot(factionId: number)}
        {@const challenge = state.challenge?.factionId === factionId ? state.challenge : undefined}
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
    {/snippet}
</PlayersPanel>

<style>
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

    /* On a phone's small card, no wider than the narrowest leaves room for. */
    .crossed {
        display: flex;
        flex: 0 1 18px;
        min-width: 9px;
        color: var(--ct-challenge);
    }

    .crossed :global(svg) {
        width: 100%;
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
