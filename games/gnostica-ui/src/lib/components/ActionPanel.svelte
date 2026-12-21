<script lang="ts">
    import {
        cardName,
        cardValue,
        EndReason,
        isCardFrame,
        MachineState,
        pieceSize,
        PowerKind,
        PyramidSize,
        UseKind
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction } from '$lib/history/describe.js'
    import { holdTallest } from './holdTallest.js'
    import { coinFace } from '$lib/board/icons.js'
    import { boardPrompt, type Marked, orCard, promptsFor } from '$lib/model/powerPrompts.js'
    import { describerOf, factionLabel } from '$lib/model/names.js'
    import PowerCoin from './PowerCoin.svelte'
    import PyramidGlyph from './PyramidGlyph.svelte'
    import { pyramidColor } from '$lib/board/placement.js'
    import type { PyramidColor } from '$lib/board/pyramid.js'
    import { createdColor, createdWords } from '$lib/model/useChoices.js'
    import { untrack } from 'svelte'
    import type { Choice } from '$lib/model/session.svelte.js'

    const session = getGameSession()

    // While a card in play is swapped for another from the hand, the panel holds a still copy of
    // what it showed (session.svelte.ts swapPlay), so the turn's opening prompt in between does not
    // flash up before the new card's.
    let live: HTMLElement | undefined = $state()
    let still: string | undefined = $state()
    $effect(() => {
        if (!session.swapping) {
            still = undefined
        } else if (untrack(() => still) === undefined) {
            still = untrack(() => live?.innerHTML)
        }
    })

    const game = $derived(session.gameState)
    const machineState = $derived(game.machineState)

    const ended = $derived(
        (game.result !== undefined || session.gameCall !== undefined) && !session.isViewingHistory
    )
    const acting = $derived(
        !session.isViewingHistory &&
            session.isMyTurn &&
            !ended &&
            session.actingFaction !== undefined
    )
    const names = $derived(describerOf(session))
    // While waiting: the last thing that happened, or who is being waited for.
    const lastLine = $derived.by(() => {
        const shown = session.actions.slice(0, game.actionCount)
        for (const action of shown.toReversed()) {
            const line = describeAction(action, names)
            if (line) return line
        }
        return undefined
    })

    const frame = $derived(game.currentFrame())
    const step = $derived(game.currentStep())
    const stepCard = $derived(frame && isCardFrame(frame) ? frame.cardId : undefined)
    const target = $derived(game.target)
    const myScore = $derived(session.actingFaction ? game.scoreOf(session.actingFaction.id) : 0)
    const twoColours = $derived(session.myFactions.length > 1)
    const factionNote = $derived(
        twoColours && session.actingFaction
            ? `${factionLabel(session, session.actingFaction.id)}: `
            : ''
    )

    const winners = $derived(
        game.winningPlayerIds.map((playerId) => session.getPlayerName(playerId)).join(' and ')
    )
    const endText = $derived.by(() => {
        switch (game.endReason) {
            case EndReason.Challenge:
                return `${winners} won the challenge`
            case EndReason.LastStanding:
                return `${winners} ${game.winningPlayerIds.length > 1 ? 'are' : 'is'} the last standing`
            case EndReason.Repetition:
                return 'Drawn by repetition'
            case EndReason.BiddingExhausted:
                return 'The bids tied until nobody had a card: everyone loses'
            default:
                return 'The game is over'
        }
    })

    // What the board marks beside the territories `spaces`: the pyramids, and the one territory
    // among them named, each said to be at its lowest level where a sword would destroy it.
    // A choice's label, the territory the prompt has just named called "it".
    function labelOf(choice: Choice): string {
        const named = session.cardSpace && session.territoryName(session.cardSpace)
        if (!session.listedOnCardSpace || !named) return choice.label
        return choice.label.replace(named, 'it')
    }

    // The pyramid a choice leaves, pictured on a phone in place of its words: what a sword leaves
    // of the pyramid it attacks, or the one a cup adds, in the colour it adds.
    function pictureOf(
        choice: Choice
    ): { color: PyramidColor; size: PyramidSize; destroyed: boolean; words?: string } | undefined {
        const use = choice.use
        if (use?.kind === UseKind.AttackPyramid) {
            const size = pieceSize(use.pieceId)
            const left = size - use.damage
            return {
                color: pyramidColor(game, use.pieceId),
                size: (left > 0 ? left : size) as PyramidSize,
                destroyed: left <= 0
            }
        }
        if (use?.kind === UseKind.CreatePyramid) {
            return {
                color: createdColor(game, use),
                size: use.grown ? PyramidSize.Medium : PyramidSize.Small,
                destroyed: false,
                words: createdWords(game, use)
            }
        }
        return undefined
    }

    // A cup's several pyramids, offered in one sentence: add a [small red] or a [small blue]
    // pyramid.
    const creating = $derived(
        session.listedChoices.length > 1 &&
            session.listedChoices.every((choice) => choice.use?.kind === UseKind.CreatePyramid)
    )
    // The words before each of them: "a", then ", a", and before the last "or a" (", or a" after
    // two or more).
    function before(index: number, count: number): string {
        if (index === 0) return 'add a'
        if (index < count - 1) return ', a'
        return count > 2 ? ', or a' : ' or a'
    }

    const rolling = $derived(session.gameState.starWheel)
    const canEnd = $derived(!session.repeatingEnds.plain)
    const canCallChallenge = $derived(session.canChallenge && !session.repeatingEnds.challenge)

    // What the board marks, before a target is tapped. A territory goes unnamed until it is
    // tapped: a name makes the prompt longer, and more often wrap.
    function marked(spaces: string[]): Marked {
        const pieces = [...session.pieceTargets]
        return {
            pyramids: pieces.length > 0,
            territories: spaces.length > 0,
            lowestPyramids:
                pieces.length > 0 &&
                pieces.every((pieceId) => pieceSize(pieceId) === PyramidSize.Small)
        }
    }
</script>

{#snippet button(label: string, onclick: () => void, quiet = false)}
    <button type="button" class="inline" class:quiet {onclick}>{label}</button>
{/snippet}

{#snippet noUndo()}
    <em class="note">(can't be undone)</em>
{/snippet}

<div class="panel" {@attach holdTallest}>
    {#if still !== undefined}
        <!-- The panel's own markup, copied from itself a moment before. -->
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        <div class="still" inert>{@html still}</div>
    {/if}
    <div class="live" bind:this={live} hidden={still !== undefined}>
        {#if ended}
            <span class="ending">{endText}</span>
        {:else if !acting}
            <span
                >{lastLine ??
                    (session.isViewingHistory
                        ? 'The game begins'
                        : 'Bidding for first place')}</span
            >
        {:else if machineState === MachineState.Bidding}
            <span>{factionNote}Choose a card to bid for turn order</span>
        {:else if machineState === MachineState.TakingBidCards}
            {@const room = session.actingFaction?.room() ?? 0}
            <span
                >Take {room} bid card{room === 1 ? '' : 's'} back ({session.picks.length} chosen)
                {#if session.picks.length === room}{@render button('Take them', () =>
                        session.takeBidCards()
                    )}{/if}</span
            >
        {:else if session.drawing}
            <span
                >{machineState === MachineState.RefreshingFirst
                    ? 'The last turn repeated a position. '
                    : ''}{#if session.deckAction === 'draw'}Choose cards to discard, then {@render button(
                        `Draw ${session.drawRoom}`,
                        () => session.draw(session.drawRoom)
                    )}
                    {@render noUndo()}{:else}Choose cards to discard{/if}
                {#if machineState === MachineState.ChoosingOption && session.picks.length === 0}{@render button(
                        'Pass',
                        () => session.draw(0),
                        true
                    )}{/if}
                {#if machineState !== MachineState.ChoosingOption}{@render button(
                        'Skip',
                        () => session.skipPower(),
                        true
                    )}{/if}</span
            >
        {:else if machineState === MachineState.MovingZodiac}
            <span
                >{factionNote}{session.actingFaction?.zodiac === undefined
                    ? 'Choose your sign: place your zodiac pyramid on any sign of the Star Wheel (top left)'
                    : 'Move your zodiac pyramid one to three signs on round the Star Wheel (top left)'}</span
            >
        {:else if machineState === MachineState.ChoosingOption}
            {#if session.facingFor && session.selectedPieceCard !== undefined}
                <span
                    >Turn the pyramid, or {@render button(
                        `Activate ${cardName(session.selectedPieceCard)}`,
                        () => session.activateUnderSelected()
                    )}</span
                >
            {:else if session.facingFor}
                <span>Which way should it point?</span>
            {:else if session.canPlace}
                <span>{factionNote}Place a small pyramid on an empty space</span>
            {:else}
                <span
                    >{factionNote}Activate a card you stand on, play one from your hand, turn a
                    pyramid, or {@render button('Draw', () => session.openDraw())}</span
                >
            {/if}
        {:else if machineState === MachineState.UsingPowers && step}
            {@const asks = promptsFor(step.step.kind, !session.targetFirst)}
            <span class="step">
                {#if stepCard !== undefined}<strong>{cardName(stepCard)}</strong>{:else}<strong
                        >Star Wheel</strong
                    >{/if}
                <svg class="coin" viewBox="-13 -13 26 26" aria-hidden="true"
                    ><PowerCoin kind={coinFace(step.step)} /></svg
                >
                <!-- While a choice made is sent and plays out, and taps go unheard, only the
                     power's name: its prompt and choices would flash up and go again. -->
                {#if !session.choosing}
                    <!-- Nothing to ask. -->
                {:else if game.currentTurn().moonSpace}
                    thin the space the Moon filled
                {:else if session.deckAction === 'turnOver'}
                    turn over and play from the draw pile {@render noUndo()}
                {:else if session.recallLimit > 0}
                    draw from the discards
                    {#if session.picks.length > 0}{@render button(
                            `Take ${session.picks.length}`,
                            () => session.recall()
                        )}{/if}
                {:else if session.uses.length === 0}
                    nothing it can do here
                {:else if session.selectedHalf}
                    {session.selectedHalf.label}; the next power finishes it:
                    {session.awaitingCredit
                        ? 'which minion did the deed?'
                        : session.selectedPartner === undefined && session.partnerChoices.length > 0
                          ? 'which minion?'
                          : session.facingFor
                            ? 'which way should it point?'
                            : session.destinationChoices.size > 0 &&
                                session.listedChoices.length === 0
                              ? 'where does it end?'
                              : session.cardPrompt && session.listedChoices.length === 0
                                ? session.cardPrompt
                                : 'how?'}
                {:else if session.selectedMinion === undefined && session.minionChoices.length > 0}
                    {asks.minion}
                {:else if session.pickedPrompt}
                    {session.pickedPrompt}
                {:else if session.selectedTarget === undefined && session.cardPrompt}
                    <!-- The territory the cards act on, also marked for what else it offers, goes
                         unsaid: the card's half names it. -->
                    {@const pyramids = session.pieceTargets.size > 0}
                    {@const others = [...session.spaceTargets].filter(
                        (key) => !session.cardSpaces.has(key)
                    )}
                    {pyramids || others.length > 0
                        ? orCard(
                              asks.targetOrCard ?? boardPrompt(asks, marked(others)),
                              session.cardPrompt
                          )
                        : session.cardPrompt}
                {:else if session.selectedTarget === undefined}
                    {boardPrompt(asks, marked([...session.spaceTargets]))}
                {:else if session.awaitingCredit}
                    <!-- Asked only where the Star Wheel's bonus would follow the minion credited. -->
                    which minion did the deed?
                {:else if session.facingFor}
                    which way should it point?
                {:else if session.destinationChoices.size > 0 && session.listedChoices.length === 0}
                    {asks.where}
                {:else if session.cardPrompt && session.listedOnCardSpace}
                    {session.cardPrompt}, or
                {:else if session.cardPrompt}
                    {creating
                        ? `${session.cardPrompt}, or`
                        : session.listedChoices.length > 0
                          ? `${asks.how} Or ${session.cardPrompt}`
                          : session.cardPrompt}
                {:else if session.listedChoices.length !== 1 && !creating}
                    {asks.how}
                {/if}
            </span>
            <!-- The choices and the buttons to pass on share a line, after the prompt and beside it
                 where there is room. -->
            {@const listing =
                session.selectedTarget !== undefined &&
                !session.awaitingCredit &&
                !session.facingFor &&
                (session.listedChoices.length > 0 || session.deckAction === 'lay')}
            {@const skipping = session.canSkip && !game.currentTurn().moonSpace}
            {#if session.choosing && (listing || skipping)}
                <span class="choices">
                    {#if listing}
                        {@const pictured = session.listedChoices.filter(
                            (choice) => pictureOf(choice) !== undefined
                        )}
                        {#if pictured.length > 0}
                            <!-- On a phone, the pyramid each leaves (what a sword leaves of it, or
                                 what a cup adds), so the choices and the buttons to pass on keep
                                 to one line; kept together, as one row of what could be. A cup's
                                 are one sentence, its buttons naming only the size and colour. -->
                            <span class="pictured">
                                {#each pictured as choice, index (choice.key)}
                                    {@const picture = pictureOf(choice)}
                                    {#if picture}
                                        {#if creating}{before(index, pictured.length)}{/if}
                                        <button
                                            type="button"
                                            class="inline pictured-choice"
                                            aria-label={choice.label}
                                            title={choice.label}
                                            onclick={() => session.chooseChoice(choice.key)}
                                        >
                                            <span class="word"
                                                >{creating ? picture.words : choice.label}</span
                                            >
                                            <PyramidGlyph
                                                color={picture.color}
                                                size={picture.size}
                                                destroyed={picture.destroyed}
                                            />
                                        </button>
                                    {/if}
                                {/each}
                                <!-- Unsaid on a phone, where the buttons picture the pyramids. -->
                                {#if creating}<span class="noun">pyramid</span>{/if}
                            </span>
                        {/if}
                        {#each session.listedChoices.filter((choice) => !pictured.includes(choice)) as choice (choice.key)}
                            {@render button(labelOf(choice), () =>
                                session.chooseChoice(choice.key)
                            )}
                        {/each}
                        <!-- A trade shows the other hand, so it is never taken back. -->
                        {#if session.listedChoices.some((choice) => choice.use?.kind === UseKind.Trade)}
                            {@render noUndo()}
                        {/if}
                        {#if session.deckAction === 'lay'}
                            <span
                                >{session.listedChoices.length > 0 ? 'or tap' : 'Tap'} the draw pile to
                                lay its top card {@render noUndo()}</span
                            >
                        {/if}
                    {/if}
                    {#if skipping}
                        {@render button('Skip', () => session.skipPower(), true)}
                    {/if}
                </span>
            {/if}
        {:else if machineState === MachineState.FinishingTurn}
            <span
                >{factionNote}Score {myScore} of {target}.
                {#if canEnd}{@render button('End turn', () => session.endTurn(false))}{/if}
                {#if rolling && canEnd && canCallChallenge}or{/if}
                {#if canCallChallenge}{@render button('Challenge', () =>
                        session.endTurn(true)
                    )}{/if}
                <!-- The Star Wheel's die is rolled as the turn ends, which nothing takes back. -->
                {#if rolling && (canEnd || canCallChallenge)}then roll Zodiac {@render noUndo()}{/if}
                {#if session.repeatingEnds.plain}<em>Ending here repeats an earlier position</em
                    >{/if}
            </span>
        {/if}
    </div>
</div>

<style>
    /* The prompt and its buttons as one run of text, so the buttons follow its last words on
       their line where there is room rather than dropping to a line of their own; the still copy
       held while a card in play is swapped lays out the same. */
    .live,
    .still {
        display: block;
    }

    .live[hidden] {
        display: none;
    }

    .panel {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 8px;
        min-height: 40px;
        padding: 0 16px;
        text-align: center;
        font-size: 17px;
        letter-spacing: 0.02em;
        color: var(--gn-table-ink);
    }

    .step strong {
        font-weight: 600;
        color: var(--gn-gold);
    }

    .coin {
        display: inline-block;
        width: 24px;
        height: 24px;
        vertical-align: -6px;
    }

    /* Inline, so each button wraps on its own after the prompt's words. */
    .choices {
        display: inline;
    }

    .choices > * {
        display: inline-block;
        margin: 3px 0;
        vertical-align: middle;
    }

    /* The pyramids the choices leave, kept on one line together. */
    .pictured {
        white-space: nowrap;
    }

    .pictured > .inline {
        display: inline-flex;
        vertical-align: middle;
    }

    /* Always the prompt's last words, so it wraps whole rather than splitting across lines. */
    .note {
        font-size: 0.85em;
        color: var(--gn-table-ink-quiet);
        white-space: nowrap;
    }

    .ending {
        font-size: 19px;
        color: var(--gn-gold);
    }

    .inline {
        padding: 0 8px;
        margin-left: 2px;
        border: 1px solid rgb(214 181 104 / 0.8);
        border-radius: 8px;
        font-size: inherit;
        font-weight: 600;
        color: inherit;
        background: transparent;
    }

    .inline.pictured-choice {
        display: inline-flex;
        align-items: center;
    }

    .inline.pictured-choice :global(.glyph) {
        display: none;
    }

    @media (max-width: 639px) {
        .inline.pictured-choice {
            padding: 1px 9px;
        }

        .inline.pictured-choice .word {
            display: none;
        }

        .pictured .noun {
            display: none;
        }

        .inline.pictured-choice :global(.glyph) {
            display: block;
        }
    }

    .inline.quiet {
        border-color: rgb(239 230 208 / 0.4);
        font-weight: 500;
    }

    @media (hover: hover) {
        .inline:hover {
            background: rgb(239 230 208 / 0.1);
        }
    }

    .inline:active {
        background: rgb(239 230 208 / 0.1);
    }

    @media (max-width: 639px) {
        .panel {
            min-height: 2lh;
            font-size: 14px;
            padding: 0 8px;
        }
    }
</style>
