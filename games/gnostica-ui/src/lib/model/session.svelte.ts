import { hasManualStagedSelection, type TitlePreferences } from '@tabletop/frontend-components'
import { inPlayOf } from './inPlay.js'
import type { GameAction } from '@tabletop/common'
import {
    ActionType,
    ActivateCard,
    Bid,
    DrawCards,
    EndTurn,
    Facing,
    type GnosticaPreferences,
    GnosticaPreferenceDefinition,
    type GnosticaProjectedState,
    HAND_LIMIT,
    type HydratedFaction,
    type HydratedGnosticaGameState,
    HydratedActivateCard,
    HydratedPlacePyramid,
    isCardFrame,
    isDrawCards,
    isEndTurn,
    isLegalUse,
    isUsePower,
    legalUses,
    bidStrength,
    isRevealBids,
    MachineState,
    mayTurn,
    MoveZodiac,
    Orient,
    pieceFaction,
    pieceSize,
    PlacePyramid,
    PlayCard,
    PowerKind,
    type PowerUse,
    revealsCards,
    type Space,
    type Territory,
    segmentPower,
    SkipPower,
    spacesInPlay,
    TakeBidCards,
    TurnOverCard,
    UseKind,
    UsePower,
    targetFromConfig,
    tradeWouldRepeat,
    wouldRepeat,
    zodiacChoices
} from '@tabletop/gnostica'
import { chariotStopOf, powerShowOf } from '$lib/board/powerShow.js'
import { winnersOf } from '$lib/board/winners.js'
import { type Half, isCombined, shortcutHalves } from './shortcuts.js'
import {
    CardTableSession,
    alikeUses,
    type CardPool,
    distinctUses,
    type InPlay,
    MinionChoosing,
    type PowerScene,
    type PowerShow,
    type PyramidColor,
    spaceKey,
    spacesWon,
    type SuitOption,
    type TableBoard,
    type TwoLegStop
} from '@tabletop/card-territory-ui'
import { describeAction, describeMove } from '$lib/history/describe.js'
import { GNOSTICA_HISTORY } from '$lib/history/historyEntries.js'
import { actionCoins } from '$lib/history/useCoins.js'
import {
    choiceKey,
    choiceLabel,
    destinationOf,
    emptiesBoard,
    minionOf,
    minionsOf,
    overkill,
    takenCardOf,
    SUIT_KINDS,
    type SuitKind,
    suitOf,
    targetOf,
    theCard,
    turnedPiece,
    withFacing
} from './useChoices.js'
import { strongestBidders } from '@tabletop/card-territory'
import {
    type BidsShown,
    type CoinFace,
    type HistoryRules,
    pieceTargetKey,
    spaceTargetKey
} from '@tabletop/card-territory-ui'
import {
    chosenChoice,
    chosenCard,
    chosenCount,
    chosenCredit,
    chosenFinish,
    chosenMinion,
    chosenPartner,
    chosenPicks,
    chosenSuit,
    chosenTarget,
    type DrawSelectionValues,
    DrawStageOrder,
    isDrawOpen,
    opened,
    type PickSelectionValues,
    PickStageOrder,
    type PlaySelectionValues,
    PlayStageOrder,
    withChoice,
    withCard,
    withCount,
    withCredit,
    withoutCard,
    withoutUse,
    withSuit,
    withFinish,
    withMinion,
    withPartner,
    withPicks,
    withTarget
} from './selection.js'

// A choice offered for the target picked: a use, labelled, chosen on the board when it sends
// something to a space, or in the hand or the discards when it takes a card from there.
export type Choice = {
    key: string
    label: string
    target: string
    minion?: number
    use?: PowerUse
    half?: Half
    destination?: Space
    card?: number
    fromDiscard?: true
}

// Powers whose targets are offered at once, with no minion to choose first: what a use does is
// the same whichever minion reaches what it acts on (a rod's direction and a sword's damage
// follow from the destination or damage chosen). The suits' minions are recorded for the Star
// Wheel, which asks for the minion only where its bonus would follow it.
const TARGET_FIRST: ReadonlySet<PowerKind> = new Set([
    PowerKind.OrientTarget,
    PowerKind.Replace,
    PowerKind.Relocate,
    PowerKind.Trade,
    PowerKind.Cup,
    PowerKind.Rod,
    PowerKind.Coin,
    PowerKind.Sword
])

// The coin of each suit the Magician's power could be used as, and what it would do.
const SUIT_COINS: Record<SuitKind, Pick<SuitOption, 'face' | 'name'>> = {
    [PowerKind.Cup]: { face: 'cup', name: 'Cup: add a pyramid or territory' },
    [PowerKind.Rod]: { face: 'rod', name: 'Rod: move or push' },
    [PowerKind.Coin]: { face: 'coin', name: 'Coin: grow' },
    [PowerKind.Sword]: { face: 'sword', name: 'Sword: attack' }
}

export class GnosticaGameSession extends CardTableSession<
    GnosticaProjectedState,
    HydratedGnosticaGameState
> {
    readonly preferences: TitlePreferences<typeof GnosticaPreferences> = this.createPreferences(
        GnosticaPreferenceDefinition
    )

    protected viewPreferences() {
        return this.preferences
    }

    inPlayOf(state: HydratedGnosticaGameState, actions: readonly GameAction[]): InPlay {
        return inPlayOf(state, actions)
    }

    boardOf(state: GnosticaProjectedState): TableBoard {
        return state.board
    }

    pieceFactionOf(pieceId: number): number {
        return pieceFaction(pieceId)
    }

    pieceSizeOf(pieceId: number) {
        return pieceSize(pieceId)
    }

    endsTurn(action: GameAction): boolean {
        return isEndTurn(action)
    }

    // The End turn that ended the game is the challenger's.
    private winningTerritories: ReadonlyMap<string, PyramidColor> = $derived.by(() => {
        const ending = this.actions.findLast((action) => isEndTurn(action))
        return spacesWon(isEndTurn(ending) ? winnersOf(this.gameState, ending.factionId) : [])
    })

    override get wonSpaces(): ReadonlyMap<string, PyramidColor> {
        return this.winningTerritories
    }

    powerShowOf(
        action: GameAction,
        scene: PowerScene<HydratedGnosticaGameState>
    ): PowerShow | undefined {
        return powerShowOf(action, scene)
    }

    override twoLegStopOf(
        action: GameAction,
        from: HydratedGnosticaGameState
    ): TwoLegStop | undefined {
        return chariotStopOf(action, from)
    }

    boardCardIds(state: HydratedGnosticaGameState): number[] {
        return state.board.territories.map((territory) => territory.cardId)
    }

    override spentCards(action: GameAction): readonly number[] {
        const discards = isDrawCards(action) ? action.discards : []
        return [...super.spentCards(action), ...discards]
    }

    // Judgement's, and the card the Star or the Tower lays from the discards.
    override takesDiscards(action: GameAction): boolean {
        if (!isUsePower(action)) return false
        const { use } = action
        return use.kind === UseKind.Recall || takenCardOf(use)?.fromDiscard === true
    }

    tradeIn(action: GameAction): { factionId: number; withId: number } | undefined {
        if (!isUsePower(action) || action.use.kind !== UseKind.Trade) return undefined
        const withId = action.metadata?.tradedWith
        return withId === undefined ? undefined : { factionId: action.factionId, withId }
    }

    poolOf(state: HydratedGnosticaGameState): CardPool | undefined {
        if (state.machineState !== MachineState.TakingBidCards) return undefined
        return { label: 'Bid cards', cards: state.bidPool }
    }

    // The game waits on each of the viewer's colours still to bid, or on the one whose turn it is.
    protected awaits(faction: HydratedFaction): boolean {
        if (this.turnState.machineState === MachineState.Bidding) return faction.hasBid !== true
        return faction.id === this.turnFaction?.id
    }

    get bidding(): boolean {
        return this.gameState.machineState === MachineState.Bidding
    }

    // Teams tie as teams, so only colours each for itself are named as tied.
    protected bidsShownBy(action: GameAction): BidsShown | undefined {
        if (!isRevealBids(action) || !action.metadata) return undefined
        const { bids, seats } = action.metadata
        if (seats || this.gameState.teamed) return { bids, seats }
        const tied = strongestBidders(bids, (bid) => bidStrength(bid.cardId))
        return { bids, tied: tied.map((bid) => bid.factionId) }
    }

    protected override inGame(faction: HydratedFaction): boolean {
        return faction.isActive()
    }

    protected describeAction(action: GameAction): string | undefined {
        return describeAction(action, this.describer)
    }

    get historyRules(): HistoryRules {
        return GNOSTICA_HISTORY
    }

    moveWords(action: GameAction): string {
        return describeMove(action, this.describer)
    }

    override moveCoins(action: GameAction): CoinFace[] {
        return actionCoins(action)
    }

    canBid = $derived(this.canAct(ActionType.Bid))
    canTakePool = $derived(this.canAct(ActionType.TakeBidCards))
    canMoveZodiac = $derived(this.canAct(ActionType.MoveZodiac))
    canPlace = $derived(this.canAct(ActionType.PlacePyramid))
    canActivate = $derived(this.canAct(ActionType.ActivateCard))
    canPlay = $derived(this.canAct(ActionType.PlayCard))
    canDraw = $derived(this.canAct(ActionType.DrawCards))
    canTurnOver = $derived(this.canAct(ActionType.TurnOverCard))
    canOrient = $derived(this.canAct(ActionType.Orient))
    canUsePower = $derived(this.canAct(ActionType.UsePower))
    canSkip = $derived(this.canAct(ActionType.SkipPower))
    canEndTurn = $derived(this.canAct(ActionType.EndTurn))

    isChoosingOption = $derived(this.turnState.machineState === MachineState.ChoosingOption)

    private play = this.ownSelection<PlaySelectionValues>(PlayStageOrder)
    private pickSelection = this.ownSelection<PickSelectionValues>(PickStageOrder)
    private drawSelection = this.ownSelection<DrawSelectionValues>(DrawStageOrder)

    currentPower: PowerKind | undefined = $derived(this.turnState.currentStep()?.step.kind)

    picks: number[] = $derived(chosenPicks(this.pickSelection.current))
    drawing: boolean = $derived(
        (this.canDraw && isDrawOpen(this.drawSelection.current)) ||
            this.turnState.machineState === MachineState.RefreshingFirst ||
            (this.canDraw && this.currentPower === PowerKind.Refresh)
    )

    private legalOrRepeating: PowerUse[] = $derived(
        this.canUsePower ? legalUses(this.turnState) : []
    )
    private legal: PowerUse[] = $derived(
        this.legalOrRepeating.filter(
            (use) => !tradeWouldRepeat(this.turnState, use, this.game.config)
        )
    )
    // Whether "no repeats" keeps the player from a trade the power would otherwise allow.
    tradeRepeats: boolean = $derived(this.legal.length < this.legalOrRepeating.length)

    // The suits the Magician's power could be used as now, one of which is chosen before anything
    // else: from then on it is that suit's power, asked for in the same way.
    usableSuits: ReadonlySet<PowerKind> = $derived.by(() =>
        this.currentPower === PowerKind.Any
            ? new Set(this.legal.flatMap((use) => suitOf(use) ?? []))
            : new Set()
    )

    chosenSuit: SuitKind | undefined = $derived.by(() => {
        const suit = chosenSuit(this.play.current)
        if (suit !== undefined && this.usableSuits.has(suit)) return suit
        return this.usableSuits.size === 1
            ? SUIT_KINDS.find((only) => this.usableSuits.has(only))
            : undefined
    })

    choosingSuit: boolean = $derived(this.usableSuits.size > 0 && this.chosenSuit === undefined)

    private chooseSuit(suit: SuitKind) {
        if (this.choosing && this.usableSuits.has(suit)) this.play.set(withSuit({}, suit))
    }

    override get suitOptions(): SuitOption[] {
        if (this.usableSuits.size === 0) return []
        return SUIT_KINDS.map((suit) => ({
            ...SUIT_COINS[suit],
            usable: this.usableSuits.has(suit),
            chosen: this.chosenSuit === suit,
            choose: () => this.chooseSuit(suit)
        }))
    }

    // The power as it is being used: the Magician's as the suit chosen for it.
    powerInUse: PowerKind | undefined = $derived.by(() => this.chosenSuit ?? this.currentPower)

    uses: PowerUse[] = $derived.by(() => {
        if (this.choosingSuit) return []
        const suit = this.chosenSuit
        return suit === undefined ? this.legal : this.legal.filter((use) => suitOf(use) === suit)
    })

    // The Chariot, Strength, Death and Sun offer their two powers one at a time; a first power
    // only legal as half of a combined use waits for the second to finish it.
    private singleUses: PowerUse[] = $derived(
        this.uses.filter((use) => !isCombined(use) && !overkill(this.turnState, use))
    )
    halves: Half[] = $derived(
        shortcutHalves(this.turnState, this.uses, new Set(this.singleUses.map(choiceKey)))
    )

    // Whether the current power offers its targets at once (TARGET_FIRST, with Auto-pick
    // minions on). The first power of the Chariot, Strength, Death and the Sun too: a first
    // power held for the second (a half) is offered whichever minion uses it, and the second
    // finishes it whichever minion reaches.
    targetFirst: boolean = $derived(
        this.autoMinions && this.powerInUse !== undefined && TARGET_FIRST.has(this.powerInUse)
    )

    // For a power offering its targets at once, the uses alike but for their minion, by the
    // key of the one standing for them all: the pyramid acted on itself where it is a minion
    // (a rod's minion moving itself), otherwise the largest, then the one on the most valuable
    // card, then the lowest.
    private alikeUses: ReadonlyMap<string, PowerUse[]> = $derived.by(() => {
        if (!this.targetFirst) return new Map()
        // What it acts on and where it goes are part of it: a rod's minions push their own ways,
        // and the Hermit's territory is the one its minion targets.
        return alikeUses(
            this.singleUses,
            (use) => {
                const destination = destinationOf(this.turnState, use)
                return [
                    targetOf(this.turnState, use),
                    destination ? spaceKey(destination) : '',
                    choiceKey(this.withoutMinion(use))
                ].join(' ')
            },
            choiceKey,
            (use, than) => this.usesBetter(use, than)
        )
    })

    private distinctUses: PowerUse[] = $derived(
        this.targetFirst
            ? distinctUses(this.singleUses, this.alikeUses, choiceKey)
            : this.singleUses
    )

    // Of two uses alike but for their minions: the one whose pyramid acted on is its own minion,
    // then the one with the stronger minions (the shared actsBetter).
    private usesBetter(use: PowerUse, than: PowerUse): boolean {
        const ranking = (candidate: PowerUse) => ({
            minions: minionsOf(candidate),
            ...('pieceId' in candidate ? { acted: candidate.pieceId } : {})
        })
        return this.actsBetter(ranking(use), ranking(than))
    }

    // The halves on offer: with targets offered at once, those alike but for their first minion
    // as one, finished by any of their completions.
    private firstHalves: Half[] = $derived.by(() => {
        if (!this.targetFirst) return this.halves
        const groups = new Map<string, Half>()
        for (const half of this.halves) {
            const key = [
                'half',
                half.target,
                half.destination ? spaceKey(half.destination) : '',
                half.card ?? '',
                half.label
            ].join('|')
            const held = groups.get(key)
            if (held) held.completions.push(...half.completions)
            else groups.set(key, { ...half, key, completions: [...half.completions] })
        }
        return [...groups.values()]
    })

    // Everything the current power could do first: single uses and the first halves of
    // combined ones, each with the minion acting (unless it only lends its reach) and what it
    // acts on.
    private firstChoices: Choice[] = $derived([
        ...this.distinctUses.map((use) => {
            const destination = destinationOf(this.turnState, use)
            const minion = this.targetFirst ? undefined : minionOf(use)
            return {
                key: choiceKey(use),
                label: choiceLabel(this.turnState, use),
                target: targetOf(this.turnState, use),
                use,
                ...(minion === undefined ? {} : { minion }),
                ...(destination ? { destination } : {}),
                ...takenCardOf(use)
            }
        }),
        ...this.firstHalves.map((half) => ({
            key: half.key,
            label: half.label,
            target: half.target,
            ...(this.targetFirst ? {} : { minion: half.minion }),
            half,
            ...(half.destination ? { destination: half.destination } : {}),
            ...(half.card === undefined ? {} : { card: half.card })
        }))
    ])

    // Judgement's minion only sets how many cards it takes back, so with Auto-pick minions on
    // the one taking the most acts with no choice made.
    private pickedRecall: boolean = $derived(
        this.autoMinions && this.currentPower === PowerKind.Recall
    )

    // The minion, the target and what it offers there, chosen as in every title whose powers
    // minions use.
    private chooser = new MinionChoosing<Choice>({
        options: () => this.firstChoices,
        autoMinions: () => this.autoMinions,
        targetFirst: () => this.targetFirst,
        picksMinion: () => this.pickedRecall,
        chosenMinion: () => chosenMinion(this.play.current),
        chosenTarget: () => chosenTarget(this.play.current),
        strongest: (minions) => this.strongestMinion(minions),
        pieceSpace: (pieceId) => this.turnState.board.pyramid(pieceId)
    })

    get minionChoices(): number[] {
        return this.chooser.minionChoices
    }

    // What the minion chosen could do first, or any minion where none is to be chosen, apart from
    // uses that take a card, which the prompt words by the card.
    offeredUses: PowerUse[] = $derived.by(() =>
        this.minionChoicesOf
            .filter((choice) => choice.card === undefined)
            .flatMap(({ use, half }) =>
                use ? [use] : (half?.completions.flatMap((each) => each.use ?? []) ?? [])
            )
    )

    // The pyramids marked that would act on themselves, for the prompt to tell from those a minion
    // targets.
    selfTargets: ReadonlySet<number> = $derived(
        new Set(
            this.offeredUses.flatMap((use) =>
                'pieceId' in use && minionsOf(use).includes(use.pieceId) ? [use.pieceId] : []
            )
        )
    )

    get selectedMinion(): number | undefined {
        return this.chooser.selectedMinion
    }

    get targetChoices(): ReadonlySet<string> {
        return this.chooser.targetChoices
    }

    get selectedTarget(): string | undefined {
        return this.chooser.selectedTarget
    }

    private get minionChoicesOf(): Choice[] {
        return this.chooser.ofMinion
    }

    private get targetedChoices(): Choice[] {
        return this.chooser.targeted
    }

    private chosenFirst: Choice | undefined = $derived.by(() => {
        const key = chosenChoice(this.play.current)
        const chosen = this.targetedChoices.find((choice) => choice.key === key)
        if (chosen) return chosen
        const [only] = this.targetedChoices
        // A card laid from the deck is drawn only by tapping the pile, and the last territory
        // destroyed only by the choice that says everyone loses.
        return this.targetedChoices.length === 1 &&
            only &&
            !only.destination &&
            !this.fromPile(only) &&
            !(only.use && emptiesBoard(this.turnState, only.use))
            ? only
            : undefined
    })

    // The first half chosen of a combined use, which the second power must finish.
    selectedHalf: Half | undefined = $derived(this.chosenFirst?.half)

    // The minions that may use the second power, chosen first unless targets are offered at
    // once, when every one's finish is offered together.
    partnerChoices: number[] = $derived(
        this.selectedHalf && !this.targetFirst
            ? [...new Set(this.selectedHalf.completions.map((completion) => completion.partner))]
            : []
    )

    selectedPartner: number | undefined = $derived.by(() => {
        const partner = chosenPartner(this.play.current)
        if (partner !== undefined && this.partnerChoices.includes(partner)) return partner
        const [only] = this.partnerChoices
        return this.partnerChoices.length === 1 ? only : undefined
    })

    // With targets offered at once, the combined uses finishing the half, alike but for their
    // minions, by the key of the one standing for them all (actsBetter): where a rod leaves the
    // pyramid is part of it, as each minion pushes its own way.
    private finishingAlike: ReadonlyMap<string, PowerUse[]> = $derived.by(() => {
        const half = this.selectedHalf
        if (!half || !this.targetFirst) return new Map()
        return alikeUses(
            half.completions.map((completion) => completion.use),
            (use) => {
                const destination = destinationOf(this.turnState, use)
                return [
                    destination ? spaceKey(destination) : '',
                    choiceKey(this.withoutMinion(use))
                ].join(' ')
            },
            choiceKey,
            (use, than) => this.usesBetter(use, than)
        )
    })

    // The combined uses the chosen partner can finish the half with, or with targets offered at
    // once, any minion can.
    private finishingChoices: Choice[] = $derived.by(() => {
        const half = this.selectedHalf
        if (half && this.targetFirst) {
            return [...this.finishingAlike.keys()].flatMap((key) => {
                const use = this.finishingAlike.get(key)?.find((alike) => choiceKey(alike) === key)
                if (!use) return []
                const destination = destinationOf(this.turnState, use)
                return [
                    {
                        key,
                        label: choiceLabel(this.turnState, use),
                        target: half.target,
                        use,
                        ...(destination ? { destination } : {}),
                        ...takenCardOf(use)
                    }
                ]
            })
        }
        const partner = this.selectedPartner
        if (!half || partner === undefined) return []
        const seen = new Map<string, Choice>()
        for (const completion of half.completions) {
            if (completion.partner !== partner) continue
            const use = completion.use
            const key = choiceKey(use)
            if (seen.has(key)) continue
            const destination = destinationOf(this.turnState, use)
            seen.set(key, {
                key,
                label: choiceLabel(this.turnState, use),
                target: half.target,
                use,
                ...(destination ? { destination } : {}),
                ...takenCardOf(use)
            })
        }
        return [...seen.values()]
    })

    // The choices on offer now: the first power's for the target chosen, or how the second
    // power finishes a half.
    choices: Choice[] = $derived(this.selectedHalf ? this.finishingChoices : this.targetedChoices)

    // Choices made by tapping a space: where a pyramid or territory would be sent.
    destinationChoices: ReadonlyMap<string, Choice> = $derived.by(() => {
        const destinations = new Map<string, Choice>()
        for (const choice of this.choices) {
            if (!choice.destination) continue
            const key = spaceKey(choice.destination)
            // The Hermit or a rod may send a pyramid or the card under it to one space: what was
            // tapped goes, listed first (MinionChoosing's targeted).
            const held = destinations.get(key)
            if (!held || held.target === choice.target) destinations.set(key, choice)
        }
        return destinations
    })

    // Choices made by tapping a card: the card a territory is laid as, grows into or shrinks
    // into, from the hand or (the Star and the Tower) the discard pile. A minion has one target
    // space, so once the minion is chosen these are offered without a tap on the board. A card
    // that could be used more than one way stays listed.
    private cardChoices: Choice[] = $derived.by(() => {
        if (this.selectedChoice) return []
        const offered = this.selectedTarget === undefined ? this.minionChoicesOf : this.choices
        const byCard = new Map<number, Choice[]>()
        for (const choice of offered) {
            if (choice.card !== undefined) {
                byCard.set(choice.card, [...(byCard.get(choice.card) ?? []), choice])
            }
        }
        return [...byCard.values()].flatMap(([only, ...more]) =>
            only && more.length === 0 ? [only] : []
        )
    })

    handChoices: ReadonlyMap<number, Choice> = $derived(this.cardMap(this.cardChoices, false))
    // Shown in a row of their own, as Judgement's picks are, in card order.
    discardChoices: ReadonlyMap<number, Choice> = $derived(this.cardMap(this.cardChoices, true))

    // The spaces the offered cards go to, before one is tapped: each marked and tappable. Where
    // the cards a tap uses go to several, those spaces are lettered, the letter shown on the space
    // and on each such card, so a card's space reads at a glance; a card that could go to several
    // carries none, and its tap narrows the board to its spaces instead.
    cardSpaces: ReadonlyMap<string, string> = $derived.by(() => {
        if (this.selectedTarget !== undefined) return new Map()
        const spacesOf = (choices: Choice[]) => [
            ...new Set(
                choices
                    .filter((choice) => choice.target.startsWith('space:'))
                    .map((choice) => choice.target.slice(6))
            )
        ]
        const lettered = spacesOf(this.cardChoices)
            .map((key) => {
                const [x = 0, y = 0] = key.split(',').map(Number)
                return { key, x, y }
            })
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map(({ key }) => key)
        const letters = new Map(
            lettered.length > 1
                ? lettered.map((key, index) => [key, String.fromCharCode(65 + index)])
                : []
        )
        return new Map(
            spacesOf(this.offeredCardChoices).map((key) => [key, letters.get(key) ?? ''])
        )
    })

    // The letter of the space an offered card goes to, where there are several.
    cardLetter(cardId: number, fromDiscard = false): string | undefined {
        const choice = (fromDiscard ? this.discardChoices : this.handChoices).get(cardId)
        if (!choice?.target.startsWith('space:')) return undefined
        return this.cardSpaces.get(choice.target.slice(6)) || undefined
    }

    // Cards that go to several spaces, before one is tapped: a tap picks the card (stage `card`)
    // and the board then marks only its spaces, a tap on one using it there.
    private pickableChoices: ReadonlyMap<number, Choice[]> = $derived.by(() => {
        if (this.selectedChoice || this.selectedTarget !== undefined) return new Map()
        const byCard = new Map<number, Choice[]>()
        for (const choice of this.minionChoicesOf) {
            if (choice.card !== undefined) {
                byCard.set(choice.card, [...(byCard.get(choice.card) ?? []), choice])
            }
        }
        return new Map(
            [...byCard].filter(
                ([, choices]) => new Set(choices.map((choice) => choice.target)).size > 1
            )
        )
    })

    pickedCard: number | undefined = $derived.by(() => {
        const card = chosenCard(this.play.current)
        return card !== undefined && this.pickableChoices.has(card) ? card : undefined
    })

    // The cards offered in the hand and the discards: those a tap uses, and those it picks.
    offeredHand: ReadonlySet<number> = $derived(this.offeredFrom(false))
    offeredDiscards: ReadonlySet<number> = $derived(this.offeredFrom(true))

    private offeredFrom(fromDiscard: boolean): ReadonlySet<number> {
        const picks = [...this.pickableChoices]
            .filter(([, [first]]) => (first?.fromDiscard === true) === fromDiscard)
            .map(([card]) => card)
        const used = fromDiscard ? this.discardChoices : this.handChoices
        return new Set([...used.keys(), ...picks].toSorted((a, b) => a - b))
    }

    // Every card choice offered before a target is tapped, picked by a tap or used by one.
    private offeredCardChoices: Choice[] = $derived([
        ...this.cardChoices,
        ...[...this.pickableChoices.values()].flat()
    ])

    private byCard(choice: Choice): boolean {
        return this.cardChoices.some((offered) => offered.key === choice.key)
    }

    // Targets to tap on the board: those with something to choose beyond a card.
    boardTargets: ReadonlySet<string> = $derived(
        new Set(
            this.minionChoicesOf
                .filter((choice) => !this.byCard(choice))
                .map((choice) => choice.target)
        )
    )

    // What choosing an offered card does now, for the prompt.
    // A territory named in a prompt, by its space's key: "the Ten of Swords".
    territoryName(key: string): string | undefined {
        const territory = this.territoryAt(key)
        return territory ? theCard(territory.cardId) : undefined
    }

    territoryAt(key: string): Territory | undefined {
        return this.turnState.board.territories.find((candidate) => spaceKey(candidate) === key)
    }

    // The territory the offered cards would grow or shrink, where they all act on one: a minion
    // targets one space, but with targets offered at once, the cards may be for several.
    cardSpace: string | undefined = $derived.by(() => {
        const spaces = new Set<string>()
        for (const choice of this.cardChoices) {
            const use = choice.use ?? choice.half?.completions[0]?.use
            if (use?.kind === UseKind.GrowTerritory || use?.kind === UseKind.AttackTerritory) {
                spaces.add(spaceKey(use))
            }
        }
        const [only, ...more] = spaces
        return more.length === 0 ? only : undefined
    })

    cardPrompt: string | undefined = $derived.by(() => {
        const kinds = new Set(
            this.offeredCardChoices.map(
                (choice) => (choice.use ?? choice.half?.completions[0]?.use)?.kind
            )
        )
        if (kinds.size === 0) return undefined
        const fromHand = this.offeredHand.size > 0
        const fromDiscard = this.offeredDiscards.size > 0
        const cards =
            fromHand && fromDiscard
                ? 'a hand card or a discard'
                : fromHand
                  ? 'a card from hand'
                  : 'a discard'
        if (kinds.size > 1) return `use ${cards}`
        // Named once it is tapped; before, unnamed, to keep the prompt short.
        const named =
            this.selectedTarget === undefined
                ? 'a territory'
                : ((this.cardSpace && this.territoryName(this.cardSpace)) ?? 'the territory')
        const [kind] = kinds
        switch (kind) {
            case UseKind.GrowTerritory:
                return `grow ${named} into ${cards}`
            case UseKind.AttackTerritory:
                return `shrink ${named} into ${cards}`
            default:
                return `lay ${cards} on the wasteland`
        }
    })

    // With a card picked: where it goes.
    pickedPrompt: string | undefined = $derived.by(() => {
        const card = this.pickedCard
        if (card === undefined) return undefined
        const [first] = this.pickableChoices.get(card) ?? []
        const use = first?.use ?? first?.half?.completions[0]?.use
        switch (use?.kind) {
            case UseKind.GrowTerritory:
                return `grow which territory into ${theCard(card)}?`
            case UseKind.AttackTerritory:
                return `shrink which territory into ${theCard(card)}?`
            default:
                return `lay ${theCard(card)} on which wasteland?`
        }
    })

    // Choices offered as a list beside the target: everything not chosen by a space, the pile or
    // a card.
    listedChoices: Choice[] = $derived(
        this.choices.filter(
            (choice) => !choice.destination && !this.fromPile(choice) && !this.byCard(choice)
        )
    )

    // Whether every listed choice acts on the territory the offered cards act on, as a sword's
    // blow that destroys it beside the cards it could shrink into: the prompt names it once,
    // and the choices call it "it".
    listedOnCardSpace: boolean = $derived(
        this.cardSpace !== undefined &&
            this.listedChoices.length > 0 &&
            this.listedChoices.every((choice) => {
                const use = choice.use
                return (
                    (use?.kind === UseKind.AttackTerritory ||
                        use?.kind === UseKind.GrowTerritory) &&
                    spaceKey(use) === this.cardSpace
                )
            })
    )

    // Laying the top card of the deck on the target, chosen by tapping the pile.
    pileChoice: Choice | undefined = $derived(this.choices.find((choice) => this.fromPile(choice)))

    // The use chosen and ready to send but for its orientation.
    selectedChoice: Choice | undefined = $derived.by(() => {
        if (!this.selectedHalf) return this.chosenFirst
        const key = chosenFinish(this.play.current)
        const chosen = this.finishingChoices.find((choice) => choice.key === key)
        if (chosen) return chosen
        // The Sun's coin can only grow what its cup has just made, so it follows at once.
        const [only] = this.finishingChoices
        const sun =
            only?.use?.kind === UseKind.CreatePyramid || only?.use?.kind === UseKind.CreateTerritory
        return this.finishingChoices.length === 1 && only && sun ? only : undefined
    })

    // The minions that could be credited with the use chosen, asked for only where the Star
    // Wheel's bonus would follow the one credited: the wheel is on, its bonus not yet offered this
    // turn, and the colour's zodiac pyramid stands on the segment of the use's suit.
    // A combined use credits both its minions, so the question is asked only where the uses
    // alike credit different minions.
    creditChoices: number[] = $derived.by(() => {
        const choice = this.selectedChoice
        if (!this.targetFirst || !choice?.use) return []
        if (!this.wheelFollows(choice.use)) return []
        const alike = this.alikeOf(choice.key)
        const credits = new Set(alike.map((use) => minionsOf(use).toSorted().join(',')))
        if (credits.size < 2) return []
        return [...new Set(alike.flatMap(minionsOf))]
    })

    private alikeOf(key: string): PowerUse[] {
        return (this.selectedHalf ? this.finishingAlike : this.alikeUses).get(key) ?? []
    }

    private wheelFollows(use: PowerUse): boolean {
        const state = this.turnState
        const turn = state.turn
        const frame = turn?.frames.at(-1)
        if (!state.starWheel || !turn || turn.bonusOffered || !frame || !isCardFrame(frame)) {
            return false
        }
        const zodiac = state.turnFaction().zodiac?.segment
        return zodiac !== undefined && segmentPower(zodiac) === suitOf(use)
    }

    selectedCredit: number | undefined = $derived.by(() => {
        const credit = chosenCredit(this.play.current)
        return credit !== undefined && this.creditChoices.includes(credit) ? credit : undefined
    })

    // Whether the use chosen waits for its minion to be credited.
    awaitingCredit: boolean = $derived(
        this.creditChoices.length > 1 && this.selectedCredit === undefined
    )

    // The choice as the minion credited makes it.
    private credited(choice: Choice): Choice {
        const credit = this.selectedCredit
        if (credit === undefined || choice.key !== this.selectedChoice?.key) return choice
        const crediting = this.alikeOf(choice.key).filter((alike) =>
            minionsOf(alike).includes(credit)
        )
        const use = crediting.reduce<PowerUse | undefined>(
            (held, alike) => (held === undefined || this.usesBetter(alike, held) ? alike : held),
            undefined
        )
        return use ? { ...choice, key: choiceKey(use), use } : choice
    }

    // The pyramid whose way to point is being chosen: the selected use's, or an option's.
    facingFor: { pieceId?: number; space: Space; required: boolean } | undefined = $derived.by(
        () => {
            if (this.isChoosingOption) return this.optionFacing
            if (this.awaitingCredit) return undefined
            const choice = this.selectedChoice
            const use = choice?.use
            if (!choice || !use) return undefined
            const required =
                (use.kind === UseKind.CreatePyramid && use.copyOf === undefined) ||
                use.kind === UseKind.Orient ||
                use.kind === UseKind.Replace
            if (!required && !mayTurn(this.turnState, use)) return undefined
            const pieceId = turnedPiece(use)
            const space =
                choice.destination ??
                (pieceId !== undefined
                    ? this.turnState.spaceOf(pieceId)
                    : 'x' in use
                      ? { x: use.x, y: use.y }
                      : undefined)
            if (space === undefined) return undefined
            return { ...(pieceId === undefined ? {} : { pieceId }), space, required }
        }
    )

    // The pyramid added, or the one replaced, whose way is asked though the player tapped no target,
    // there being only one: said, as nothing else has said what is about to happen.
    untoldChoice: string | undefined = $derived.by(() => {
        const choice = this.selectedChoice
        const kind = choice?.use?.kind
        if (chosenTarget(this.play.current) !== undefined) return undefined
        return kind === UseKind.CreatePyramid || kind === UseKind.Replace
            ? choice?.label
            : undefined
    })

    private turningIsThePower: boolean = $derived(
        !this.isChoosingOption && this.selectedChoice?.use?.kind === UseKind.Orient
    )

    // Whether the picker offers to leave the pyramid as it points: where turning it is optional,
    // and where turning it is the power itself, which leaving it skips.
    facingOptional: boolean = $derived(
        this.facingFor !== undefined &&
            (!this.facingFor.required || (this.turningIsThePower && this.canSkip))
    )

    // Facings the step allows: every one for a new or turned pyramid; for Orient and the Devil,
    // the ones it does not already have.
    facingChoices: Facing[] = $derived.by(() => {
        const facing = this.facingFor
        if (!facing) return []
        const all = [Facing.Up, Facing.North, Facing.East, Facing.South, Facing.West]
        const current =
            facing.pieceId === undefined
                ? undefined
                : this.turnState.board.pyramid(facing.pieceId)?.facing
        const turning =
            this.isChoosingOption && facing.pieceId !== undefined
                ? true
                : this.selectedChoice?.use?.kind === UseKind.Orient
        return turning ? all.filter((candidate) => candidate !== current) : all
    })

    // Judgement: the most cards the chosen minion may take back from the discard pile.
    recallLimit: number = $derived.by(() => {
        const minion = this.selectedMinion
        if (this.currentPower !== PowerKind.Recall || minion === undefined) return 0
        const room = this.actingFaction?.room() ?? 0
        return Math.min(this.turnState.minionPips(minion), room)
    })

    tapDiscard(cardId: number) {
        if (this.quiet) return
        const offered = this.discardChoices.get(cardId)
        if (offered) {
            this.chooseCard(offered)
            return
        }
        if (this.offeredDiscards.has(cardId)) {
            this.pickCard(cardId)
            return
        }
        if (this.recallLimit === 0) return
        if (this.picks.includes(cardId)) {
            this.pickSelection.set(
                withPicks(
                    this.pickSelection.current,
                    this.picks.filter((picked) => picked !== cardId)
                )
            )
        } else if (this.picks.length < this.recallLimit) {
            this.pickSelection.set(withPicks(this.pickSelection.current, [...this.picks, cardId]))
        }
    }

    override recall() {
        const minionId = this.selectedMinion
        if (this.quiet || minionId === undefined || this.picks.length === 0) return
        this.sendUse(
            {
                key: 'recall',
                label: 'Take the cards picked',
                target: 'discard',
                use: { kind: UseKind.Recall, minionId, cardIds: this.picks }
            },
            undefined
        )
    }

    // ---- Options at the start of a turn ----
    // None is offered on the board while cards are being picked to discard for a draw.

    activatable: ReadonlySet<string> = $derived.by(() => {
        const faction = this.actingFaction
        if (!this.canActivate || !faction || this.drawing) return new Set()
        return new Set(
            this.turnState.board.territories
                .filter((territory) =>
                    HydratedActivateCard.canActivate(
                        this.turnState,
                        faction.id,
                        territory.x,
                        territory.y
                    )
                )
                .map(spaceKey)
        )
    })

    placeable: ReadonlySet<string> = $derived.by(() => {
        if (!this.canPlace || this.drawing) return new Set()
        return new Set(
            spacesInPlay(this.turnState)
                .filter((space) =>
                    HydratedPlacePyramid.canPlaceAt(this.turnState, space.x, space.y)
                )
                .map(spaceKey)
        )
    })

    orientable: ReadonlySet<number> = $derived.by(() => {
        const faction = this.actingFaction
        if (!this.canOrient || !faction || this.drawing) return new Set()
        return new Set(this.turnState.board.piecesOf(faction.id).map((pyramid) => pyramid.id))
    })

    private optionFacing: { pieceId?: number; space: Space; required: boolean } | undefined =
        $derived.by(() => {
            const target = chosenTarget(this.play.current)
            if (target === undefined) return undefined
            if (target.startsWith('piece:')) {
                const pieceId = Number(target.slice(6))
                if (!this.orientable.has(pieceId)) return undefined
                return { pieceId, space: this.turnState.spaceOf(pieceId), required: true }
            }
            const key = target.slice(6)
            if (!this.placeable.has(key)) return undefined
            const [x, y] = key.split(',').map(Number)
            return { space: { x: x ?? 0, y: y ?? 0 }, required: true }
        })

    // The card under the pyramid picked to turn, which may be activated instead.
    selectedPieceCard: number | undefined = $derived.by(() => {
        const option = this.optionFacing
        if (!this.isChoosingOption || option?.pieceId === undefined) return undefined
        if (!this.activatable.has(spaceKey(option.space))) return undefined
        return this.turnState.board.territoryAt(option.space)?.cardId
    })

    activateUnderSelected() {
        const option = this.optionFacing
        if (option?.pieceId !== undefined) this.activate(option.space)
    }

    private get quiet(): boolean {
        return this.updatingVisibleState
    }

    tapPiece(pieceId: number) {
        if (this.quiet) return
        if (this.isChoosingOption) {
            if (this.orientable.has(pieceId)) this.play.set(withTarget({}, pieceTargetKey(pieceId)))
            return
        }
        if (!this.canUsePower) return
        if (this.awaitingCredit) {
            if (this.creditChoices.includes(pieceId)) this.chooseCredit(pieceId)
            return
        }
        if (this.selectedHalf) {
            if (this.partnerChoices.includes(pieceId)) {
                this.play.set(withPartner(this.play.current, pieceId, 'manual'))
                this.commitIfReady()
            }
            return
        }
        const key = pieceTargetKey(pieceId)
        // A target once the minion is chosen, or at once where no minion is to be chosen.
        const targeting = this.selectedMinion !== undefined || this.minionChoices.length === 0
        if (targeting && this.boardTargets.has(key)) {
            this.chooseTarget(key)
            return
        }
        if (this.minionChoices.includes(pieceId)) {
            this.play.set(withMinion(this.play.current, pieceId, 'manual'))
        }
    }

    tapSpace(space: Space) {
        if (this.quiet) return
        const key = spaceKey(space)
        if (this.isChoosingOption) {
            if (this.placeable.has(key)) {
                this.play.set(withTarget({}, spaceTargetKey(space)))
            } else if (this.activatable.has(key)) {
                this.activate(space)
            }
            return
        }
        if (!this.canUsePower) return
        const destination = this.destinationChoices.get(key)
        if (destination) {
            this.chooseChoice(destination.key)
            return
        }
        const target = spaceTargetKey(space)
        const picked = this.pickedCard
        if (picked !== undefined) {
            const there = (this.pickableChoices.get(picked) ?? []).filter(
                (choice) => choice.target === target
            )
            const [only, ...more] = there
            if (only && more.length === 0) this.chooseCard(only)
            else if (only) this.chooseTarget(target)
            return
        }
        if (this.boardTargets.has(target) || this.cardSpaces.has(key)) this.chooseTarget(target)
    }

    // The minion credited, the target and choice it follows kept as stages before it.
    private chooseCredit(minion: number) {
        let selection = this.play.current
        const target = this.selectedTarget
        const choice = this.selectedChoice
        if (target !== undefined && chosenTarget(selection) === undefined) {
            selection = withTarget(selection, target)
        }
        if (this.selectedHalf) {
            if (choice && chosenFinish(selection) === undefined) {
                selection = withFinish(selection, choice.key)
            }
        } else if (choice && chosenChoice(selection) === undefined) {
            selection = withChoice(selection, choice.key, 'auto')
        }
        this.play.set(withCredit(selection, minion))
        this.commitIfReady()
    }

    private chooseTarget(target: string) {
        let selection = this.play.current
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.play.set(withTarget(selection, target))
        this.commitIfReady()
    }

    // A card that goes to several spaces, picked, or let go of by a second tap.
    private pickCard(cardId: number) {
        if (this.pickedCard === cardId) {
            this.play.set(withoutCard(this.play.current))
            return
        }
        let selection = this.play.current
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.play.set(withCard(selection, cardId))
    }

    // A card tapped in the hand or the discards chooses its use, and the target with it if none
    // was tapped.
    private chooseCard(choice: Choice) {
        if (this.selectedTarget !== undefined) {
            this.chooseChoice(choice.key)
            return
        }
        let selection = this.play.current
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.play.set(withChoice(withTarget(selection, choice.target), choice.key, 'manual'))
        this.commitIfReady()
    }

    chooseChoice(key: string) {
        if (this.quiet || !this.choices.some((choice) => choice.key === key)) return
        if (this.selectedHalf) {
            let selection = this.play.current
            if (this.selectedPartner !== undefined && chosenPartner(selection) === undefined) {
                selection = withPartner(selection, this.selectedPartner, 'auto')
            }
            this.play.set(withFinish(selection, key))
        } else {
            this.play.set(withChoice(this.play.current, key, 'manual'))
        }
        this.commitIfReady()
    }

    chooseFacing(facing: Facing | undefined) {
        if (this.quiet) return
        const option = this.optionFacing
        if (this.isChoosingOption && option && facing !== undefined) {
            const faction = this.actingFaction
            if (!faction) return
            if (option.pieceId !== undefined) {
                this.act(
                    this.createPlayerAction(Orient, {
                        factionId: faction.id,
                        pieceId: option.pieceId,
                        facing
                    })
                )
            } else {
                this.act(
                    this.createPlayerAction(PlacePyramid, {
                        factionId: faction.id,
                        ...option.space,
                        facing
                    })
                )
            }
            return
        }
        if (facing === undefined && this.turningIsThePower) {
            this.skipPower()
            return
        }
        const choice = this.selectedChoice
        if (!choice) return
        this.sendUse(choice, facing)
    }

    // Commits as soon as nothing is left to choose: one choice and no way to turn.
    private commitIfReady() {
        const choice = this.selectedChoice
        if (!choice || this.awaitingCredit || this.facingFor) return
        this.sendUse(choice, undefined)
    }

    private sendUse(choice: Choice, facing: Facing | undefined) {
        const faction = this.actingFaction
        if (!faction) return
        const use = this.useWithFacing(this.credited(choice), facing)
        if (!use || !isLegalUse(this.turnState, use)) return
        this.act(
            this.createPlayerAction(UsePower, {
                factionId: faction.id,
                use,
                ...(revealsCards(use) ? { revealsInfo: true } : {})
            })
        )
    }

    private useWithFacing(choice: Choice, facing: Facing | undefined): PowerUse | undefined {
        const chosen = choice.use
        if (chosen === undefined || facing === undefined) return chosen
        const exact = this.uses.find(
            (use) => choiceKey(use) === choice.key && 'facing' in use && use.facing === facing
        )
        return exact ?? withFacing(chosen, facing)
    }

    activate(space: Space) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.activatable.has(spaceKey(space))) return
        this.act(this.createPlayerAction(ActivateCard, { factionId: faction.id, ...space }))
    }

    tapHandCard(cardId: number) {
        if (this.quiet) return
        const faction = this.actingFaction
        if (!faction) return
        if (this.drawing) {
            const picks = this.picks.includes(cardId)
                ? this.picks.filter((picked) => picked !== cardId)
                : [...this.picks, cardId]
            this.pickSelection.set(withPicks(this.pickSelection.current, picks))
            return
        }
        const handChoice = this.handChoices.get(cardId)
        if (handChoice) {
            this.chooseCard(handChoice)
        } else if (this.offeredHand.has(cardId)) {
            this.pickCard(cardId)
        } else if (this.canBid) {
            this.act(
                this.createPlayerAction(Bid, {
                    factionId: faction.id,
                    cardId,
                    simultaneousGroupId: this.bidRoundId
                })
            )
        } else if (this.canTakeBackPlay || (this.canPlay && this.isChoosingOption)) {
            // Staged, not sent: the first thing done with it carries it (stagedCard)
            this.stage(cardId)
        }
    }

    tapPoolCard(cardId: number) {
        if (this.quiet || !this.canTakePool) return
        const room = this.actingFaction?.room() ?? 0
        if (this.picks.includes(cardId)) {
            this.pickSelection.set(
                withPicks(
                    this.pickSelection.current,
                    this.picks.filter((picked) => picked !== cardId)
                )
            )
        } else if (this.picks.length < room) {
            this.pickSelection.set(withPicks(this.pickSelection.current, [...this.picks, cardId]))
        }
    }

    takeBidCards() {
        const faction = this.actingFaction
        if (this.quiet || !faction || this.picks.length !== faction.room()) return
        this.act(
            this.createPlayerAction(TakeBidCards, { factionId: faction.id, cardIds: this.picks })
        )
    }

    openDraw() {
        if (this.quiet || !this.canDraw) return
        this.drawSelection.set(opened(this.drawSelection.current))
    }

    // How many cards would bring the hand to six, after the picked discards.
    drawMost: number = $derived.by(() => {
        const faction = this.actingFaction
        if (!faction) return 0
        const room = HAND_LIMIT - (faction.handCount - this.picks.length)
        return Math.min(room, this.turnState.drawableCount(this.picks))
    })

    // How many drawing now would take: all there is room for, unless the player asks for fewer.
    drawRoom: number = $derived(
        Math.min(chosenCount(this.pickSelection.current) ?? this.drawMost, this.drawMost)
    )

    // With nothing discarded, drawing none is Pass or Skip.
    canDrawFewer: boolean = $derived(this.drawRoom > (this.picks.length > 0 ? 0 : 1))
    canDrawMore: boolean = $derived(this.drawRoom < this.drawMost)

    drawFewer() {
        if (!this.quiet && this.canDrawFewer) this.chooseCount(this.drawRoom - 1)
    }

    drawMore() {
        if (!this.quiet && this.canDrawMore) this.chooseCount(this.drawRoom + 1)
    }

    private chooseCount(count: number) {
        this.pickSelection.set(withCount(this.pickSelection.current, count))
    }

    draw(drawCount: number) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.canDraw) return
        this.act(
            this.createPlayerAction(DrawCards, {
                factionId: faction.id,
                discards: this.picks,
                drawCount: Math.min(drawCount, this.drawMost),
                revealsInfo: drawCount > 0
            })
        )
    }

    // What tapping the deck does now. Every draw is the player's own tap, on the pile or
    // the panel's Draw button, as a draw reveals cards and cannot be taken back.
    deckAction: 'draw' | 'turnOver' | 'lay' | undefined = $derived.by(() => {
        if (this.canTurnOver) return 'turnOver'
        if (this.drawing && this.canDraw && this.drawRoom > 0) return 'draw'
        if (this.pileChoice && !this.facingFor) return 'lay'
        return undefined
    })

    tapDeck() {
        const faction = this.actingFaction
        if (this.quiet || !faction) return
        switch (this.deckAction) {
            case 'turnOver':
                this.act(
                    this.createPlayerAction(TurnOverCard, {
                        factionId: faction.id,
                        revealsInfo: true
                    })
                )
                return
            case 'draw':
                this.draw(this.drawRoom)
                return
            case 'lay':
                if (this.pileChoice) this.chooseChoice(this.pileChoice.key)
                return
        }
    }

    // Passes over the current power. There is no ending every power left at once: a major's
    // powers are rarely passed over so many times that tapping Skip for each is a burden.
    skipPower() {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.canSkip) return
        this.act(this.createPlayerAction(SkipPower, { factionId: faction.id }))
    }

    zodiacOptions: number[] = $derived(
        this.canMoveZodiac && this.actingFaction
            ? zodiacChoices(this.actingFaction.zodiac?.segment)
            : []
    )

    moveZodiac(segment: number) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.zodiacOptions.includes(segment)) return
        this.act(this.createPlayerAction(MoveZodiac, { factionId: faction.id, segment }))
    }

    // The score a challenger needs, as the game was set up.
    pointsToWin: number = $derived(targetFromConfig(this.game.config))

    canChallenge: boolean = $derived(this.canEndTurn && this.turnState.challenge === undefined)

    // Under "no repeats", the endings that would bring back an earlier position.
    repeatingEnds: { plain: boolean; challenge: boolean } = $derived.by(() => {
        if (!this.canEndTurn) return { plain: false, challenge: false }
        return {
            plain: wouldRepeat(this.turnState, false, this.game.config),
            challenge: wouldRepeat(this.turnState, true, this.game.config)
        }
    })

    endTurn(challenge: boolean) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.canEndTurn) return
        if (challenge && !this.canChallenge) return
        this.act(this.createPlayerAction(EndTurn, { factionId: faction.id, challenge }))
    }

    // A tap away from every choice lets go of all that was chosen: pyramids, spaces, choices,
    // cards picked and the draw opened. With nothing chosen, it puts down the card whose powers
    // are being used, undoing back to before it was played or activated, so long as Undo can
    // still reach that far.
    letGo() {
        if (this.quiet) return
        const chosen =
            hasManualStagedSelection(this.play.current, PlayStageOrder) ||
            hasManualStagedSelection(this.pickSelection.current, PickStageOrder) ||
            hasManualStagedSelection(this.drawSelection.current, DrawStageOrder)
        if (chosen) {
            // The Magician's suit is let go of last.
            const { suit: _suit, ...used } = this.play.current
            const using = hasManualStagedSelection(used, PlayStageOrder)
            this.play.set(using ? withoutUse(this.play.current) : {})
            this.pickSelection.set({})
            this.drawSelection.set({})
        } else {
            this.putDownTakenCard()
        }
    }

    // Cards in play, shown over the hand (model/inPlay).
    private inPlay: InPlay = $derived(this.inPlayOf(this.turnState, this.turnActions))

    cardsInPlay: number[] = $derived(this.inPlay.cards)

    // The card in play that the turn's colour played from its hand, at the bottom of the stack.
    playedFromHand: number | undefined = $derived(this.inPlay.played)

    // The discard pile as it shows, without the cards in play.
    shownDiscard: number[] = $derived(this.shownDiscardOf(this.turnState, this.inPlay))

    selectedPiece: number | undefined = $derived.by(() => {
        const target = this.selectedTarget ?? chosenTarget(this.play.current)
        if (target?.startsWith('piece:')) return Number(target.slice(6))
        return undefined
    })

    selectedSpace: string | undefined = $derived.by(() => {
        const stop = this.selectedHalf?.destination
        if (stop) return spaceKey(stop)
        const target = this.selectedTarget ?? chosenTarget(this.play.current)
        if (target?.startsWith('space:')) return target.slice(6)
        return undefined
    })

    pieceTargets: ReadonlySet<number> = $derived.by(() => {
        if (this.isChoosingOption) return this.orientable
        if (this.awaitingCredit) return new Set(this.creditChoices)
        if (this.selectedHalf) {
            return this.selectedPartner === undefined ? new Set(this.partnerChoices) : new Set()
        }
        if (this.selectedMinion === undefined && this.minionChoices.length > 0) {
            return new Set(this.minionChoices)
        }
        if (this.awaitingCredit) return new Set(this.creditChoices)
        if (this.selectedTarget !== undefined || this.pickedCard !== undefined) return new Set()
        return new Set(
            [...this.boardTargets]
                .filter((target) => target.startsWith('piece:'))
                .map((target) => Number(target.slice(6)))
        )
    })

    spaceTargets: ReadonlySet<string> = $derived.by(() => {
        if (this.isChoosingOption) return new Set([...this.placeable, ...this.activatable])
        if (this.awaitingCredit) return new Set()
        if (this.selectedTarget !== undefined) return new Set(this.destinationChoices.keys())
        if (this.selectedMinion === undefined && this.minionChoices.length > 0) return new Set()
        const picked = this.pickedCard
        if (picked !== undefined) {
            return new Set(
                (this.pickableChoices.get(picked) ?? [])
                    .filter((choice) => choice.target.startsWith('space:'))
                    .map((choice) => choice.target.slice(6))
            )
        }
        return new Set([
            ...[...this.boardTargets]
                .filter((target) => target.startsWith('space:'))
                .map((target) => target.slice(6)),
            ...this.cardSpaces.keys()
        ])
    })

    // Spaces the board must draw to mark beyond those in play, and bring into view: a first rod's
    // stop in the void, places a pyramid may be sent, and wasteland to lay a card or a pyramid on.
    markedSpaces: Space[] = $derived([
        ...(this.selectedHalf?.destination ? [this.selectedHalf.destination] : []),
        ...[...this.destinationChoices.values()].flatMap((choice) =>
            choice.destination ? [choice.destination] : []
        ),
        ...[...this.spaceTargets, ...(this.selectedSpace ? [this.selectedSpace] : [])].map(
            (key) => {
                const [x = 0, y = 0] = key.split(',').map(Number)
                return { x, y }
            }
        )
    ])

    // A minion stays marked while its target is chosen: one the player chose, even alone, or one
    // of several.
    markedMinion: number | undefined = $derived(
        this.canUsePower && (this.minionChoices.length > 1 || !this.targetFirst)
            ? this.selectedMinion
            : undefined
    )

    // Hand cards the player may tap now (and, while the card just played is still unused, any to
    // play in its place: the shared session's playableCards).
    tappableHand: ReadonlySet<number> = $derived.by(() => {
        const hand = this.actingFaction?.hand ?? []
        if (this.drawing || this.canBid || (this.canPlay && this.isChoosingOption)) {
            return new Set(hand)
        }
        return this.offeredHand
    })

    protected override readonly playType = ActionType.PlayCard

    protected override playAction(factionId: number, cardId: number): GameAction {
        return this.createPlayerAction(PlayCard, { factionId, cardId })
    }

    protected override playsFrom(state: HydratedGnosticaGameState): boolean {
        return state.machineState === MachineState.ChoosingOption
    }

    // What is done first with a card staged to play, which sends it: a power used or skipped,
    // the Fool's turn-over or the High Priestess's draw.
    protected override readonly carrierTypes: ReadonlySet<string> = new Set([
        ActionType.UsePower,
        ActionType.SkipPower,
        ActionType.TurnOverCard,
        ActionType.DrawCards
    ])

    protected clearPlay() {
        this.play.set({})
    }

    protected takesCard(action: GameAction): boolean {
        return action.type === ActionType.PlayCard || action.type === ActionType.ActivateCard
    }

    protected get usingCardPowers(): boolean {
        return this.turnState.machineState === MachineState.UsingPowers
    }

    isOwnPiece(pieceId: number): boolean {
        return this.myFactions.some((faction) => faction.id === pieceFaction(pieceId))
    }

    // A use with its minions left out, to find the uses that differ only in which minion acts. A
    // Chariot's turn between its rods goes too: it shows in where the pyramid ends, and the pyramid
    // may be turned again once there.
    private withoutMinion(use: PowerUse): PowerUse {
        if (use.kind === UseKind.Move) {
            return {
                ...use,
                legs: use.legs.map((leg) => ({ minionId: -1, distance: leg.distance }))
            }
        }
        if ('minionIds' in use) return { ...use, minionIds: use.minionIds.map(() => -1) }
        if ('minionId' in use) return { ...use, minionId: -1 }
        return use
    }

    private cardMap(choices: Choice[], fromDiscard: boolean): ReadonlyMap<number, Choice> {
        return new Map(
            choices
                .filter((choice) => (choice.fromDiscard === true) === fromDiscard)
                .flatMap((choice) =>
                    choice.card === undefined ? [] : [[choice.card, choice] as const]
                )
                .sort(([a], [b]) => a - b)
        )
    }

    private fromPile(choice: Choice): boolean {
        return choice.use?.kind === UseKind.CreateTerritory && choice.use.fromDrawPile === true
    }
}

// A card named in a sentence: "the Queen of Cups", or a major's own name, "The Chariot".
