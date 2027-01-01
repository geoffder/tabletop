<script lang="ts">
    import {
        cardName,
        cardValue,
        isCardFrame,
        MachineState,
        pieceFaction,
        pieceSize,
        PowerKind,
        PYRAMID_SIZES,
        PyramidSize,
        revealsCards,
        UseKind
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { coinFace } from '$lib/board/cardFaces.js'
    import { howPrompt, promptsFor } from '$lib/model/powerPrompts.js'
    import {
        ASK,
        boardPrompt,
        CHOOSE,
        type Marked,
        orCard,
        TAKE_BACK,
        uncapitalized
    } from '@tabletop/card-territory-ui'
    import {
        ChoiceButtons,
        NoUndo,
        PowerCoin,
        PromptPanel,
        PromptWords,
        SuitCoins
    } from '@tabletop/card-territory-ui'
    import GameEnd from './GameEnd.svelte'
    import { pyramidColor } from '$lib/board/placement.js'
    import type { PyramidColor } from '@tabletop/card-territory-ui'
    import { createdColor, createdWords } from '$lib/model/useChoices.js'
    import type { Choice } from '$lib/model/session.svelte.js'

    const session = getGameSession()

    // The turn as the player decides it: with a card staged to play, its powers' prompts.
    const game = $derived(session.turnState)
    const machineState = $derived(game.machineState)

    const frame = $derived(game.currentFrame())
    const step = $derived(game.currentStep())
    const stepCard = $derived(frame && isCardFrame(frame) ? frame.cardId : undefined)
    const target = $derived(session.pointsToWin)
    const myScore = $derived(session.actingFaction ? game.scoreOf(session.actingFaction.id) : 0)

    // What the board marks beside the territories `spaces`: the pyramids, and the one territory
    // among them named, each said to be at its lowest level where a sword would destroy it.
    // A choice's label, the territory the prompt has just named called "it".
    function labelOf(choice: Choice): string {
        if (choice.use?.kind === UseKind.Trade) {
            return CHOOSE.tradeHands(session.factionLabel(pieceFaction(choice.use.pieceId)))
        }
        const named = session.cardSpace && session.territoryName(session.cardSpace)
        if (!session.listedOnCardSpace || !named) return choice.label
        return choice.label.replace(named, 'it')
    }

    // A pyramid's size from how many heights it has left.
    function sizeOf(heights: number): PyramidSize {
        const size = PYRAMID_SIZES.find((each) => each === heights)
        if (size === undefined) throw Error(`No pyramid is ${heights} high`)
        return size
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
                size: left > 0 ? sizeOf(left) : size,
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

    // A cup's several pyramids, or the one it adds where a card could be laid instead, offered after "add a": add a [Small red] [Small blue].
    const creating = $derived(
        session.listedChoices.length > (session.cardPrompt ? 0 : 1) &&
            session.listedChoices.every((choice) => choice.use?.kind === UseKind.CreatePyramid)
    )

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
            minions: pieces.some((pieceId) => session.selfTargets.has(pieceId)),
            others: pieces.some((pieceId) => !session.selfTargets.has(pieceId)),
            lowestPyramids:
                pieces.length > 0 &&
                pieces.every((pieceId) => pieceSize(pieceId) === PyramidSize.Small)
        }
    }
</script>

{#snippet button(label: string, onclick: () => void, quiet = false)}
    <button type="button" class="inline" class:quiet {onclick}>{label}</button>
{/snippet}

{#snippet counter(sign: string, label: string, able: boolean, onclick: () => void)}
    <button type="button" class="inline quiet counter" aria-label={label} disabled={!able} {onclick}
        >{sign}</button
    >
{/snippet}

{#snippet skip()}
    {@render button('Skip', () => session.skipPower(), true)}
{/snippet}

<PromptPanel>
    {#if session.ended}
        <GameEnd />
    {:else if !session.acting}
        <PromptWords text={session.waitingLine} />
    {:else if machineState === MachineState.Bidding}
        <PromptWords text={session.bidPrompt} />
    {:else if machineState === MachineState.TakingBidCards}
        {@const room = session.actingFaction?.room() ?? 0}
        <span
            ><PromptWords
                text={`Take ${room} bid card${room === 1 ? '' : 's'} back (${session.picks.length} chosen)`}
            />
            {#if session.picks.length === room}{@render button('Take them', () =>
                    session.takeBidCards()
                )}{/if}</span
        >
    {:else if session.drawing}
        <span
            ><PromptWords
                text={`${
                    machineState === MachineState.RefreshingFirst
                        ? 'The last turn repeated a position. '
                        : ''
                }Choose cards to discard${session.drawMost > 0 ? ',' : ''}`}
            />
            {#if session.drawMost > 0}<span class="piece"
                    >then {@render counter('−', 'Draw one fewer', session.canDrawFewer, () =>
                        session.drawFewer()
                    )}{@render button(`Draw ${session.drawRoom || 'none'}`, () =>
                        session.draw(session.drawRoom)
                    )}{@render counter('+', 'Draw one more', session.canDrawMore, () =>
                        session.drawMore()
                    )}</span
                >{/if}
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
        <PromptWords
            text={session.actingFaction?.zodiac?.segment === undefined
                ? 'Choose your sign: place your zodiac pyramid on the Star Wheel'
                : 'Move your zodiac pyramid one to three signs round the Star Wheel'}
        />
    {:else if machineState === MachineState.ChoosingOption}
        {#if session.facingFor && session.selectedPieceCard !== undefined}
            <span
                ><PromptWords text="Turn the pyramid," />
                <span class="piece"
                    >or {@render button(`Activate ${cardName(session.selectedPieceCard)}`, () =>
                        session.activateUnderSelected()
                    )}</span
                ></span
            >
        {:else if session.facingFor}
            <span>Choose which way it points</span>
        {:else if session.canPlace}
            <span>Place a small pyramid on an empty space</span>
        {:else}
            <span
                ><PromptWords text="Play or activate a card, turn a pyramid," />
                <span class="piece">or {@render button('Draw', () => session.openDraw())}</span
                ></span
            >
        {/if}
    {:else if machineState === MachineState.UsingPowers && step}
        {@const asks = promptsFor(
            session.powerInUse ?? step.step.kind,
            !session.targetFirst,
            session.offeredUses
        )}
        {@const skipping = session.canSkip && !game.currentTurn().moonSpace}
        {@const how = howPrompt(
            asks,
            session.listedChoices.flatMap((choice) => choice.use ?? [])
        )}
        <span class="step">
            <span class="use"
                >{#if stepCard !== undefined}<strong class="name">{cardName(stepCard)}</strong
                    >{:else}<strong class="name">Star Wheel</strong>{/if}
                {#if session.usableSuits.size > 0}
                    <SuitCoins suits={session.suitOptions} />
                {:else}
                    <svg class="coin" viewBox="-13 -13 26 26" aria-hidden="true"
                        ><PowerCoin kind={coinFace(step.step)} /></svg
                    >
                {/if}</span
            >
            <!-- While a choice made is sent and plays out, and taps go unheard, only the
                     power's name: its prompt and choices would flash up and go again. -->
            {#if !session.choosing}
                <!-- Nothing to ask. -->
            {:else if game.currentTurn().moonSpace}
                <PromptWords text="thin the space the Moon filled" />
            {:else if session.deckAction === 'turnOver'}
                <PromptWords text={ASK.turnOver} /> <NoUndo />
            {:else if session.recallLimit > 0}
                <PromptWords text={TAKE_BACK.fromPile(session.recallLimit)} />
            {:else if session.choosingSuit}
                <PromptWords text={ASK.suit} />
            {:else if session.uses.length === 0}
                <PromptWords
                    text={session.tradeRepeats
                        ? 'trading hands would repeat an earlier position'
                        : ASK.nothing}
                />
            {:else if session.selectedHalf}
                <PromptWords
                    text={`${uncapitalized(session.selectedHalf.label)}; the next power finishes it: ${
                        session.awaitingCredit
                            ? 'choose a minion to earn the bonus'
                            : session.selectedPartner === undefined &&
                                session.partnerChoices.length > 0
                              ? ASK.which
                              : session.facingFor
                                ? ASK.facing
                                : session.destinationChoices.size > 0 &&
                                    session.listedChoices.length === 0
                                  ? 'choose where it ends'
                                  : session.cardPrompt && session.listedChoices.length === 0
                                    ? session.cardPrompt
                                    : 'choose how'
                    }`}
                />
            {:else if session.selectedMinion === undefined && session.minionChoices.length > 0}
                <PromptWords text={asks.minion} />
            {:else if session.pickedPrompt}
                <PromptWords text={session.pickedPrompt} />
            {:else if session.selectedTarget === undefined && session.cardPrompt}
                <!-- The territory the cards act on, also marked for what else it offers, goes
                         unsaid: the card's half names it. -->
                {@const pyramids = session.pieceTargets.size > 0}
                {@const others = [...session.spaceTargets].filter(
                    (key) => !session.cardSpaces.has(key)
                )}
                <PromptWords
                    text={pyramids || others.length > 0
                        ? orCard(
                              asks.targetOrCard ?? boardPrompt(asks, marked(others)),
                              session.cardPrompt
                          )
                        : session.cardPrompt}
                />
            {:else if session.selectedTarget === undefined}
                <PromptWords text={boardPrompt(asks, marked([...session.spaceTargets]))} />
            {:else if session.awaitingCredit}
                <!-- Asked only where the Star Wheel's bonus would follow the minion credited. -->
                <PromptWords text="choose a minion to earn the bonus" />
            {:else if session.facingFor}
                <PromptWords
                    text={session.untoldChoice
                        ? `${uncapitalized(session.untoldChoice)}; ${ASK.facing}`
                        : ASK.facing}
                />
            {:else if session.destinationChoices.size > 0 && session.listedChoices.length === 0}
                <PromptWords text={asks.where} />
            {:else if session.cardPrompt && session.listedOnCardSpace}
                <PromptWords text={`${session.cardPrompt}, or`} />
            {:else if session.cardPrompt}
                <PromptWords
                    text={session.listedChoices.length > 0
                        ? `${session.cardPrompt}, or`
                        : session.cardPrompt}
                />
            {:else if session.listedChoices.length !== 1 && !creating}
                <PromptWords text={how} />
            {/if}
        </span>
        <!-- The choices and the buttons to pass on share a line, after the prompt and beside it
                 where there is room. -->
        {@const listing =
            session.selectedTarget !== undefined &&
            !session.awaitingCredit &&
            !session.facingFor &&
            (session.listedChoices.length > 0 || session.deckAction === 'lay')}
        {#if session.choosing && (listing || skipping)}
            <span class="choices">
                {#if listing}
                    <ChoiceButtons
                        choices={session.listedChoices.map((choice) => {
                            const picture = pictureOf(choice)
                            return picture
                                ? { key: choice.key, label: choice.label, picture }
                                : {
                                      key: choice.key,
                                      label: labelOf(choice),
                                      final: choice.use !== undefined && revealsCards(choice.use)
                                  }
                        })}
                        lead={creating ? 'add a' : undefined}
                        onchoose={(key) => session.chooseChoice(key)}
                    />
                    {#if session.deckAction === 'lay'}
                        <span
                            >{session.listedChoices.length > 0 ? 'or lay' : 'Lay'} from the deck
                            <NoUndo /></span
                        >
                    {/if}
                {/if}
                {#if skipping}
                    {@render skip()}
                {/if}
            </span>
        {/if}
    {:else if machineState === MachineState.FinishingTurn}
        <span>
            {#if !game.turn?.optionTaken}No space is free for a pyramid.{/if}
            Score {myScore} of {target}.
            {#if canEnd}{@render button('End turn', () => session.endTurn(false))}{/if}
            {#if rolling && canEnd && canCallChallenge}or{/if}
            {#if canCallChallenge}{@render button('Challenge', () => session.endTurn(true))}{/if}
            <!-- The Star Wheel's die is rolled as the turn ends, which nothing takes back. -->
            {#if rolling && (canEnd || canCallChallenge)}then roll Zodiac <NoUndo />{/if}
            {#if session.repeatingEnds.plain}<em>Ending here repeats an earlier position</em>{/if}
        </span>
    {/if}
</PromptPanel>

<style>
    /* Wide and apart from the draw between them, which cannot be taken back. */
    .piece .inline.quiet.counter {
        padding: 0 12px;
        margin: 0 6px;
    }
</style>
