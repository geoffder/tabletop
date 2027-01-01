<script lang="ts">
    import {
        cardPowers,
        majorName,
        Major,
        PowerKind,
        SEGMENTS,
        segmentPower,
        signName,
        type PowerStep
    } from '@tabletop/gnostica'
    import { PowerCoin } from '@tabletop/card-territory-ui'
    import { POWER_TINTS } from '@tabletop/card-territory-ui'
    import { coinFace, powerTint } from '$lib/board/cardFaces.js'
    import { zodiacGlyph } from '$lib/board/zodiac.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()

    // A player aid: what every suit and major arcana does, with the coins the board shows.
    const SUITS: { kind: PowerKind; name: string; text: string }[] = [
        {
            kind: PowerKind.Cup,
            name: 'Cups: create',
            text: 'Add a small pyramid to the space your minion targets (a copy, if you target an enemy), or lay a spot card from your hand on a targeted wasteland.'
        },
        {
            kind: PowerKind.Rod,
            name: 'Rods: move',
            text: 'Move your minion, or push a pyramid it targets, up to its pips the way it points; or push the targeted territory. Not when upright.'
        },
        {
            kind: PowerKind.Coin,
            name: 'Coins: grow',
            text: 'Grow a targeted pyramid one size, or swap the targeted territory for a card from your hand worth one more.'
        },
        {
            kind: PowerKind.Sword,
            name: 'Swords: attack',
            text: 'Shrink a targeted pyramid by up to your minion’s pips, or a territory into a lesser card from your hand; to nothing destroys it.'
        }
    ]

    const MAJOR_TEXT: Record<Major, string> = {
        [Major.Fool]:
            'Turn over the top card of the deck and play it, then do the same with the next card.',
        [Major.Magician]: 'Use as a cup, rod, coin or sword.',
        [Major.HighPriestess]: 'Discard and draw, twice.',
        [Major.Empress]: 'Orient a minion, then a cup that ignores the limit of three.',
        [Major.Emperor]: 'Orient a minion, then a rod that ignores the limit of three.',
        [Major.Hierophant]: 'Replace a targeted pyramid with one of yours of its size.',
        [Major.Lovers]: 'A rod, then a cup.',
        [Major.Chariot]: 'Two rods; one pyramid moved by both may stop between them anywhere.',
        [Major.Strength]: 'Two coins; on one target they skip the step between.',
        [Major.Hermit]:
            'Send a targeted pyramid to any empty space, or a territory to any wasteland.',
        [Major.WheelOfFortune]: 'A cup that may lay the top card of the deck.',
        [Major.Justice]: 'Trade hands with the owner of the pyramid targeted, then a sword.',
        [Major.HangedMan]: 'A rod, then trade hands with the owner of the pyramid targeted.',
        [Major.Death]: 'Two swords; on one target they skip the step between.',
        [Major.Temperance]: 'Two cups.',
        [Major.Devil]: 'Orient a targeted pyramid of any colour, three times.',
        [Major.Tower]:
            'Orient a minion, then a sword that may take the lesser card from the discard pile.',
        [Major.Star]:
            'Orient a minion, then a coin that may take the greater card from the discard pile.',
        [Major.Moon]: 'A rod, then a sword; the rod may enter a full space the sword then thins.',
        [Major.Sun]: 'A cup, then a coin; on one target they skip the step between.',
        [Major.Judgement]: 'Take a card per pip of your minion from the discard pile.',
        [Major.World]: 'Use the powers of another major arcana on the board.'
    }
    // The Star Wheel's signs by suit, in the wheel's order of colours.
    const SIGN_SUITS = [
        { kind: PowerKind.Rod, name: 'Rods' },
        { kind: PowerKind.Coin, name: 'Coins' },
        { kind: PowerKind.Sword, name: 'Swords' },
        { kind: PowerKind.Cup, name: 'Cups' }
    ]
    function signsOf(kind: PowerKind): number[] {
        return Array.from({ length: SEGMENTS }, (_, index) => index + 1).filter(
            (segment) => segmentPower(segment) === kind
        )
    }
    const faceOf = (step: PowerStep | undefined) => (step ? coinFace(step) : undefined)
    const majors = Object.values(Major).filter((value): value is Major => typeof value === 'number')
</script>

<div class="guide">
    <h3>Suits</h3>
    {#each SUITS as suit (suit.kind)}
        <div class="row">
            <svg class="coins" viewBox="-13 -13 26 26" aria-hidden="true"
                ><PowerCoin kind={suit.kind} /></svg
            >
            <div><strong>{suit.name}.</strong> {suit.text}</div>
        </div>
    {/each}
    <p class="note">
        Royalty has one power of its suit. Spot cards score 1, royalty 2, major arcana 3.
    </p>
    <h3>Major arcana</h3>
    {#each majors as major (major)}
        <div class="row">
            <svg class="coins three" viewBox="-13 -13 80 26" aria-hidden="true">
                {#each [0, 1, 2] as index (index)}
                    <PowerCoin kind={faceOf(cardPowers(major)[index])} x={index * 27} />
                {/each}
            </svg>
            <div><strong>{majorName(major)}.</strong> {MAJOR_TEXT[major]}</div>
        </div>
    {/each}
    {#if session.gameState.starWheel}
        <h3>Star Wheel</h3>
        <p class="text">
            Each colour keeps one small pyramid on the wheel as its zodiac pyramid. On your first
            turn you place it on any sign; at the start of each later turn you move it one to three
            signs clockwise. Each sign belongs to the suit of its colour:
        </p>
        <div class="signs">
            {#each SIGN_SUITS as { kind, name } (kind)}
                <div class="suit">
                    <svg class="coins" viewBox="-13 -13 26 26" aria-hidden="true"
                        ><PowerCoin {kind} /></svg
                    >
                    <span>{name}</span>
                    {#each signsOf(kind) as segment (segment)}
                        <svg
                            class="sign"
                            viewBox="-11 -11 22 22"
                            role="img"
                            aria-label={signName(segment)}
                            ><path d={zodiacGlyph(segment)} stroke={powerTint(kind)}></path></svg
                        >
                    {/each}
                </div>
            {/each}
        </div>
        <p class="text">
            At the end of your turn, a minion that used the power of your sign's suit may use it
            once more (you choose which, if several did); an extra sword or rod acts as a one-pip
            minion. Then the twelve-sided die in the wheel's hub is rolled: if it shows your sign,
            your hand fills to six.
        </p>
    {/if}
    <h3>Choosing minions</h3>
    <p class="text">
        By default a power asks which minion uses it, then marks what that minion targets. With
        <strong>Auto-pick minions</strong> on (in the view menu), it marks everything any of your minions
        can reach instead: select the target and the minion is picked for you, the target itself if it
        is your minion, else the largest that reaches it. Where the Star Wheel's bonus would follow the
        minion, you are asked which one did it.
    </p>
</div>

<style>
    .guide {
        width: min(460px, 92vw);
        max-height: 70dvh;
        overflow-y: auto;
        padding: 10px 14px 12px;
        background: var(--ct-panel);
        color: var(--ct-ink);
        font-size: 13px;
        line-height: 1.35;
        letter-spacing: normal;
        text-align: left;
    }

    h3 {
        margin: 6px 0 4px;
        font-size: 12px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--ct-gold);
    }

    .row {
        display: grid;
        grid-template-columns: 84px 1fr;
        align-items: center;
        gap: 8px;
        padding: 3px 0;
        border-bottom: 1px solid var(--ct-panel-rule);
    }

    .coins {
        width: 26px;
        height: 26px;
    }

    .coins.three {
        width: 80px;
    }

    .note {
        margin: 6px 0;
        color: var(--ct-ink-quiet);
    }

    .text {
        margin: 4px 0 2px;
    }

    .signs {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 2px 12px;
        margin: 4px 0;
    }

    .suit {
        display: flex;
        align-items: center;
        gap: 5px;
    }

    .suit span {
        min-width: 3.6em;
    }

    .sign {
        width: 18px;
        height: 18px;
    }

    .sign path {
        fill: none;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
</style>
