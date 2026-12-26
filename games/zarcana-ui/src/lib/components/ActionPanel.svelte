<script lang="ts">
    import { cardName, drawLimit, Power, STOCK, UseKind } from '@tabletop/zarcana'
    import { PyramidSize, sizeName } from '@tabletop/card-territory'
    import {
        ASK,
        asPyramidColor,
        boardPrompt,
        type ChoicePicture,
        ChoiceButtons,
        CardBackFan,
        GameEnd,
        PowerCoin,
        PromptPanel,
        SuitCoins
    } from '@tabletop/card-territory-ui'
    import RestrictionIcon from './RestrictionIcon.svelte'
    import { restrictionsOn } from '$lib/model/names.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { powerCoin } from '$lib/board/cardFaces.js'
    import { howPrompt, promptsFor } from '$lib/model/powerPrompts.js'
    import type { UseChoice } from '$lib/model/useChoices.js'

    const session = getGameSession()
    // The turn as the player decides it: with a card staged to play, its power's prompts.
    const state = $derived(session.turnState)
    const frame = $derived(state.currentFrame())
    const nameOf = (factionId: number) => session.factionLabel(factionId)
    // The final scores, the winners' first.
    const scores = $derived(
        state.factions
            .toSorted((a, b) => state.scoreOf(b.id) - state.scoreOf(a.id))
            .map((faction) => `${nameOf(faction.id)} ${state.scoreOf(faction.id)}`)
            .join(', ')
    )

    // The pyramid a choice leaves, pictured on a phone in place of its words, as in Gnostica:
    // what a sword leaves of the pyramid it attacks, or the one a cup or the Lovers add.
    // One on its own has room for its words.
    function pictureOf(choice: UseChoice): { picture: ChoicePicture } | undefined {
        if (session.listedChoices.length === 1) return undefined
        const use = choice.use
        // Not where cards are demanded besides, which a picture leaves out.
        if (use.kind === UseKind.Attack && use.demand === undefined) {
            const size = STOCK.sizeOf(use.pieceId)
            const destroyed = !choice.label.startsWith('Shrink')
            return {
                picture: {
                    color: session.pieceColorOf(state, use.pieceId),
                    size: destroyed ? size : size - 1,
                    destroyed
                }
            }
        }
        if (use.kind === UseKind.Clone || use.kind === UseKind.PlaceInWasteland) {
            const faction = state.faction(STOCK.factionOf(use.minionId))
            return {
                picture: {
                    color: asPyramidColor(faction.color),
                    size: use.size,
                    destroyed: false,
                    // Only ever the player's own colour: its size tells them apart.
                    words: sizeName(use.size)
                }
            }
        }
        return undefined
    }

    // Several pyramids added, offered after "Add a": Add a [Small] [Medium] [Large].
    const creating = $derived(
        session.listedChoices.length > 1 &&
            session.listedChoices.every(
                (choice) =>
                    choice.use.kind === UseKind.Clone ||
                    choice.use.kind === UseKind.PlaceInWasteland
            )
    )

    const SUITS = [
        { suit: Power.Cup, name: 'Cup: grow or add a pyramid' },
        { suit: Power.Rod, name: 'Rod: move' },
        { suit: Power.Disc, name: 'Disc: lay a card' },
        { suit: Power.Sword, name: 'Sword: attack' }
    ] as const

    // What the board marks, before a target is tapped: pyramids, and territories; a sword's
    // pyramids said as destroyed where every blow destroys.
    const marked = $derived.by(() => {
        const pieces = [...session.pieceTargets]
        const attacks = session.choices.filter((choice) => choice.use.kind === UseKind.Attack)
        return {
            pyramids: pieces.length > 0,
            territories: session.spaceTargets.size > 0,
            lowestPyramids:
                pieces.length > 0 &&
                (pieces.every((pieceId) => STOCK.sizeOf(pieceId) === PyramidSize.Small) ||
                    (attacks.length > 0 &&
                        attacks.every((choice) => choice.label.startsWith('Destroy'))))
        }
    })
</script>

{#snippet noUndo()}
    <em class="note">(can't be undone)</em>
{/snippet}

{#snippet button(label: string, onclick: () => void, quiet = false, disabled = false)}
    <button type="button" class="inline" class:quiet {disabled} {onclick}>{label}</button>
{/snippet}

<PromptPanel>
    {#if session.ended}
        <GameEnd>
            {#snippet detail()}Final scores: {scores}{/snippet}
        </GameEnd>
    {:else if !session.acting}
        <span>{session.waitingLine}</span>
    {:else if session.canBid}
        <!-- Choosing the card is the bid. -->
        <span
            >{session.bidPrompt}{#if !state.mandatoryBids}, or {@render button(
                    'Hold back',
                    () => session.bid(),
                    true
                )}{/if}</span
        >
    {:else if session.canPayTribute}
        <span
            >The Emperor demands {session.pickCount} of your cards.
            {@render button(
                'Hand them over',
                () => session.payTribute(),
                false,
                session.picks.length !== session.pickCount
            )}</span
        >
    {:else if session.pickMode === 'wild'}
        <span
            >Discard 2 cards of one suit for a wild power
            {@render button('Cancel', () => session.cancelMode(), true)}</span
        >
    {:else if session.reorienting}
        {@const count = session.newFacings.length}
        <span
            >{session.facingFor
                ? 'Which way should it point?'
                : count > 0
                  ? 'Turn more pyramids, or'
                  : 'Choose a pyramid to turn'}
            {#if count > 0}{@render button('End turn', () => session.sendReorient())}{/if}
            {@render button('Cancel', () => session.cancelMode(), true)}</span
        >
    {:else if session.canStart}
        <span>Place a small pyramid on any territory</span>
    {:else if session.isChoosingOption}
        <span
            >Play or activate a card, or
            {#if session.canDraw}{@render button('Draw', () => session.draw())}{/if}
            {#if session.canReorient}{@render button('Turn pyramids', () =>
                    session.startReorient()
                )}{/if}
            {#if session.canWild}{@render button('Discard 2 for wild', () =>
                    session.startWild()
                )}{/if}
            {#if session.canCallEnd}{@render button('Call the end', () => session.callEnd())}{/if}
            {@render button('Pass', () => session.pass(), true)}
            {#if state.turn && state.turn.extraTurns > 0}<em class="note">(another turn to come)</em
                >{/if}</span
        >
    {:else if session.isDrawing}
        <!-- After the High Priestess's cards comes the turn she grants, so not End turn. -->
        <span
            >You may {@render button('Draw', () => session.draw())}
            {session.drawRoom === 1 ? 'one' : 'two'} more
            {@render button(
                state.turn?.drawing?.priestess ? 'Done' : 'End turn',
                () => session.endTurn(),
                true
            )}</span
        >
    {:else if frame}
        {@const coin = session.usingWildPair ? 'any' : powerCoin(frame.power)}
        {@const power = session.powerInUse ?? frame.power}
        {@const limits = restrictionsOn(power)}
        {@const asks = promptsFor(power, !session.targetFirst)}
        <span class="step">
            <strong class="name"
                >{session.usingWildPair ? 'Wild power' : cardName(frame.cardId)}</strong
            >
            {#if session.usableSuits.size > 0}
                {#if frame.copied !== undefined}as {cardName(frame.copied)}{/if}
                <SuitCoins
                    suits={SUITS.map(({ suit, name }) => ({
                        suit,
                        name,
                        face: powerCoin(suit) ?? 'any',
                        usable: session.usableSuits.has(suit)
                    }))}
                    chosen={session.chosenSuit}
                    onchoose={(suit) => session.chooseSuit(suit)}
                />
                {#if session.canSkip}<span class="beside"
                        >{@render button('Skip', () => session.skipPower(), true)}</span
                    ><span class="live-line"></span>{/if}
            {:else if coin}<svg class="coin" viewBox="-13 -13 26 26" aria-hidden="true"
                    ><PowerCoin kind={coin} /></svg
                >{/if}
            {#if frame.copied !== undefined && session.usableSuits.size === 0}as {cardName(
                    frame.copied
                )}:{/if}
            <!-- What the power asks of the minion using it; on a phone, where they would wrap the
                 prompt, only as the reason it can do nothing. -->
            {#if limits.length > 0}<span
                    class="limits"
                    class:reason={session.choices.length === 0 &&
                        !session.canTurnOver &&
                        !session.choosingSuit}
                    >{#each limits as kind (kind)}<RestrictionIcon {kind} size={17} />{/each}</span
                >{/if}
            <!-- While a choice made is sent and plays out, and taps go unheard, only the power's
                 name: its prompt and choices would flash up and go again. -->
            {#if !session.choosing}
                <!-- Nothing to ask. -->
            {:else if session.canTurnOver}
                <!-- As in Gnostica: a tap on the draw pile turns the card over. -->
                {ASK.turnOver}
                {@render noUndo()}
            {:else if session.choosingSuit}
                use it as which suit?
            {:else if session.choices.length === 0}
                {ASK.nothing}
            {:else if session.selectedMinion === undefined && session.minionChoices.length > 0}
                {asks.minion}
            {:else if session.actorChoices.size > 0}
                which minion acts, and stands up?
            {:else if session.chosenBlow}
                {session.chosenBlow.label}; {asks.how}
            {:else if session.facingFor}
                {ASK.facing}
            {:else if session.devilTurning}
                {session.newFacings.length > 0 ? 'turn more, or' : asks.target}
            {:else if session.selectedTarget === undefined}
                {session.listedChoices.length > 0 && !marked.pyramids && !marked.territories
                    ? asks.target
                    : boardPrompt(asks, marked)}
            {:else if session.sentTerritory}
                send {session.sentTerritory} where?
            {:else if session.listedChoices.length !== 1}
                {howPrompt(
                    asks,
                    session.listedChoices.map((choice) => choice.use)
                )}
            {/if}
        </span>
        <!-- The choices and the button to pass on share a line, after the prompt and beside it
             where there is room. -->
        {@const listing =
            !session.facingFor && !session.devilTurning && session.listedChoices.length > 0}
        {@const demanding = session.demandChoices.length > 0}
        {#if session.choosing && (listing || demanding || session.canSkip)}
            <span class="choices">
                {#if demanding}
                    <!-- The cards demanded, as many face down as asked for. -->
                    {#each session.demandChoices as choice (choice.key)}
                        {@const count =
                            choice.use.kind === UseKind.Attack ? choice.use.demand : undefined}
                        <button
                            type="button"
                            class="inline"
                            class:fanned={count !== undefined}
                            aria-label={choice.label}
                            title={choice.label}
                            onclick={() => session.chooseUse(choice)}
                            >{#if count === undefined}None{:else}<CardBackFan
                                    {count}
                                />{/if}</button
                        >
                    {/each}
                {/if}
                {#if listing}
                    <ChoiceButtons
                        choices={session.listedChoices.map((choice) => ({
                            key: choice.key,
                            label: choice.label,
                            ...pictureOf(choice)
                        }))}
                        {creating}
                        onchoose={(key) => {
                            const choice = session.listedChoices.find((each) => each.key === key)
                            if (choice) session.chooseUse(choice)
                        }}
                    />
                    {#if frame.power === Power.HighPriestess && session.listedChoices.some((choice) => choice.use.kind === UseKind.Draw)}up
                        to {drawLimit(state, Power.HighPriestess)}{/if}
                    <!-- A trade shows the other hand, so it is never taken back. -->
                    {#if session.listedChoices.some((choice) => choice.use.kind === UseKind.Trade)}
                        {@render noUndo()}
                    {/if}
                {/if}
                {#if session.devilTurning && session.newFacings.length > 0}
                    {@render button('Done', () => session.turnAround())}
                {:else if session.canSkip}
                    <span class:after={session.usableSuits.size > 0}
                        >{@render button('Skip', () => session.skipPower(), true)}</span
                    >
                {/if}
            </span>
        {/if}
    {/if}
</PromptPanel>

<style>
    /* Quieter than the coin and the prompt they stand between. */
    .limits {
        display: inline-flex;
        align-items: flex-end;
        gap: 4px;
        margin: 0 3px;
        vertical-align: -0.2em;
        opacity: 0.72;
    }

    /* A wild power's Skip stands beside its suits on a phone, leaving the line below to the
       prompt and its choices; elsewhere it ends the line as ever. */
    .beside {
        display: none;
    }

    @media (max-width: 639px) {
        .limits:not(.reason) {
            display: none;
        }

        .beside {
            display: inline;
        }

        .beside::after {
            content: '\A';
            white-space: pre;
        }

        /* The line below is as tall as its choices will be, so the board stays put as they come. */
        .live-line {
            display: inline-block;
            height: 34px;
            vertical-align: middle;
        }

        .after {
            display: none !important;
        }
    }

    /* A button of cards face down: as tall as one of words, the cards within its padding. */
    .fanned {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
        padding-top: 1px;
        padding-bottom: 1px;
    }
</style>
