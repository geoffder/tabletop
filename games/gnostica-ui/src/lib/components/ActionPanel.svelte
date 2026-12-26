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
        UseKind
    } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { coinFace } from '$lib/board/cardFaces.js'
    import { howPrompt, promptsFor } from '$lib/model/powerPrompts.js'
    import { ASK, boardPrompt, CHOOSE, type Marked, orCard } from '@tabletop/card-territory-ui'
    import { ChoiceButtons, PowerCoin, PromptPanel, SuitCoins } from '@tabletop/card-territory-ui'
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
    const target = $derived(game.target)
    const myScore = $derived(session.actingFaction ? game.scoreOf(session.actingFaction.id) : 0)
    const twoColours = $derived(session.myFactions.length > 1)
    const factionNote = $derived(
        twoColours && session.actingFaction
            ? `${session.factionLabel(session.actingFaction.id)}: `
            : ''
    )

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

    // A cup's several pyramids, offered after "Add a": Add a [Small red] [Small blue].
    const creating = $derived(
        session.listedChoices.length > 1 &&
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

{#snippet skip()}
    {@render button('Skip', () => session.skipPower(), true)}
{/snippet}

{#snippet noUndo()}
    <em class="note">(can't be undone)</em>
{/snippet}

<PromptPanel>
    {#if session.ended}
        <GameEnd />
    {:else if !session.acting}
        <span>{session.waitingLine}</span>
    {:else if machineState === MachineState.Bidding}
        <span>{factionNote}{session.bidPrompt}</span>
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
                >{factionNote}Play or activate a card, turn a pyramid, or {@render button(
                    'Draw',
                    () => session.openDraw()
                )}</span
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
            {#if stepCard !== undefined}<strong class="name">{cardName(stepCard)}</strong
                >{:else}<strong class="name">Star Wheel</strong>{/if}
            {#if session.usableSuits.size > 0}
                <SuitCoins suits={session.suitOptions} skip={skipping ? skip : undefined} />
            {:else}
                <svg class="coin" viewBox="-13 -13 26 26" aria-hidden="true"
                    ><PowerCoin kind={coinFace(step.step)} /></svg
                >
            {/if}
            <!-- While a choice made is sent and plays out, and taps go unheard, only the
                     power's name: its prompt and choices would flash up and go again. -->
            {#if !session.choosing}
                <!-- Nothing to ask. -->
            {:else if game.currentTurn().moonSpace}
                thin the space the Moon filled
            {:else if session.deckAction === 'turnOver'}
                {ASK.turnOver} {@render noUndo()}
            {:else if session.recallLimit > 0}
                draw from the discards
                {#if session.picks.length > 0}{@render button(`Take ${session.picks.length}`, () =>
                        session.recall()
                    )}{/if}
            {:else if session.choosingSuit}
                use it as which suit?
            {:else if session.uses.length === 0}
                nothing it can do here
            {:else if session.selectedHalf}
                {session.selectedHalf.label}; the next power finishes it:
                {session.awaitingCredit
                    ? 'which minion earns the bonus?'
                    : session.selectedPartner === undefined && session.partnerChoices.length > 0
                      ? ASK.which
                      : session.facingFor
                        ? 'which way should it point?'
                        : session.destinationChoices.size > 0 && session.listedChoices.length === 0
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
                which minion earns the bonus?
            {:else if session.facingFor}
                {session.untoldChoice ? `${session.untoldChoice};` : ''}
                {ASK.facing}
            {:else if session.destinationChoices.size > 0 && session.listedChoices.length === 0}
                {asks.where}
            {:else if session.cardPrompt && session.listedOnCardSpace}
                {session.cardPrompt}, or
            {:else if session.cardPrompt}
                {creating
                    ? `${session.cardPrompt}, or`
                    : session.listedChoices.length > 0
                      ? `${how} Or ${session.cardPrompt}`
                      : session.cardPrompt}
            {:else if session.listedChoices.length !== 1 && !creating}
                {how}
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
                                : { key: choice.key, label: labelOf(choice) }
                        })}
                        {creating}
                        onchoose={(key) => session.chooseChoice(key)}
                    />
                    <!-- A trade shows the other hand, so it is never taken back. -->
                    {#if session.listedChoices.some((choice) => choice.use?.kind === UseKind.Trade)}
                        {@render noUndo()}
                    {/if}
                    {#if session.deckAction === 'lay'}
                        <span
                            >{session.listedChoices.length > 0 ? 'or lay' : 'Lay'} from the draw pile
                            {@render noUndo()}</span
                        >
                    {/if}
                {/if}
                {#if skipping}
                    <span class:wide-only={session.usableSuits.size > 0}>{@render skip()}</span>
                {/if}
            </span>
        {/if}
    {:else if machineState === MachineState.FinishingTurn}
        <span
            >{factionNote}Score {myScore} of {target}.
            {#if canEnd}{@render button('End turn', () => session.endTurn(false))}{/if}
            {#if rolling && canEnd && canCallChallenge}or{/if}
            {#if canCallChallenge}{@render button('Challenge', () => session.endTurn(true))}{/if}
            <!-- The Star Wheel's die is rolled as the turn ends, which nothing takes back. -->
            {#if rolling && (canEnd || canCallChallenge)}then roll Zodiac {@render noUndo()}{/if}
            {#if session.repeatingEnds.plain}<em>Ending here repeats an earlier position</em>{/if}
        </span>
    {/if}
</PromptPanel>
