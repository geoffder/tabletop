import { tick } from 'svelte'
import {
    GameSession,
    hasManualStagedSelection,
    type PresentedTransition,
    type TitlePreferences,
    undoableStagedSelection
} from '@tabletop/frontend-components'
import { CardFlights } from '$lib/animators/cardFlights.svelte.js'
import { HandMotion } from '$lib/animators/handMotion.svelte.js'
import { type InPlay, inPlayOf, shownDiscardOf } from './inPlay.js'
import { GameEngine, type GameAction } from '@tabletop/common'
import {
    ActionType,
    ActivateCard,
    Bid,
    cardValue,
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
    isLegalUse,
    carriesPlay,
    legalUses,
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
    wouldRepeat,
    zodiacChoices
} from '@tabletop/gnostica'
import { boardView, type BoardView } from '$lib/board/view.js'
import { lastTurnMarks, NO_MARKS, recentTurns, type LastTurnMarks } from '$lib/board/lastTurns.js'
import { cardLayout, type CardLayout } from '$lib/board/geometry.js'
import { minimalLook } from '$lib/board/minimalLook.svelte.js'
import { type Half, isCombined, shortcutHalves } from './shortcuts.js'
import { arranged, loadHandOrder, saveHandOrder } from './handOrder.js'
import { SvelteMap } from 'svelte/reactivity'
import { LayoutMemory } from '$lib/board/placement.js'
import {
    choiceKey,
    choiceLabel,
    destinationOf,
    minionOf,
    overkill,
    takenCardOf,
    pieceKey,
    spaceKey,
    spaceTargetKey,
    targetOf,
    theCard,
    turnedPiece,
    withFacing
} from './useChoices.js'
import {
    chosenChoice,
    chosenCard,
    chosenCredit,
    chosenFinish,
    chosenMinion,
    chosenPartner,
    chosenPicks,
    chosenTarget,
    type DrawSelection,
    DrawStageOrder,
    isDrawOpen,
    opened,
    type PickSelection,
    PickStageOrder,
    type PlaySelection,
    PlayStageOrder,
    withChoice,
    withCard,
    withCredit,
    withoutCard,
    withFinish,
    withMinion,
    withPartner,
    withPicks,
    withTarget
} from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<GnosticaProjectedState, HydratedGnosticaGameState>
>[0]

// The cards' faces: the tarot art, or the minimal faces, light or dark.
export type CardFaces = 'tarot' | 'light' | 'dark'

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
    PowerKind.Disc,
    PowerKind.Sword,
    PowerKind.Any
])

// The suit a use is recorded under for the Star Wheel, if any.
function suitOf(use: PowerUse): PowerKind | undefined {
    switch (use.kind) {
        case UseKind.CreatePyramid:
        case UseKind.CreateTerritory:
            return PowerKind.Cup
        case UseKind.Move:
        case UseKind.PushTerritory:
            return PowerKind.Rod
        case UseKind.GrowPyramid:
        case UseKind.GrowTerritory:
            return PowerKind.Disc
        case UseKind.AttackPyramid:
        case UseKind.AttackTerritory:
            return PowerKind.Sword
        default:
            return undefined
    }
}

// Every minion a use names: both rods', discs' or swords' of a combined use.
function minionsOf(use: PowerUse): number[] {
    if (use.kind === UseKind.Move) return use.legs.map((leg) => leg.minionId)
    if ('minionIds' in use) return [...use.minionIds]
    if ('minionId' in use) return [use.minionId]
    return []
}

// A use with its minions left out, to find the uses that differ only in which minion acts. A
// Chariot's turn between its rods goes too: it shows in where the pyramid ends, and the pyramid
// may be turned again once there.
function withoutMinion(use: PowerUse): PowerUse {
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

export class GnosticaGameSession extends GameSession<
    GnosticaProjectedState,
    HydratedGnosticaGameState
> {
    readonly preferences: TitlePreferences<typeof GnosticaPreferences> = this.createPreferences(
        GnosticaPreferenceDefinition
    )

    // Cards flying between the hand, the piles and the board as a change plays.
    readonly cardFlights = new CardFlights()

    // The cards by the hand moving as a change plays (animators/handMotion).
    readonly handMotion: HandMotion = new HandMotion(this)

    // Where each space's pyramids were last laid out on the board shown (board/placement.ts),
    // for this visit only.
    readonly layouts = new LayoutMemory()

    // Where each card sat in the hand of the faction it belongs to, kept here rather than by the
    // hand so a card in play keeps its place when the hand is drawn afresh, as on entering full
    // screen. Plain, not state: the hand writes it as it works out its places.
    readonly handHomes: Map<number, Map<number, number>> = new Map()

    // The order each of the viewer's hands is laid out in, as dragged along it: read from the
    // browser's storage the first time the hand shows, and kept there as it is laid out again.
    private handOrders = new SvelteMap<number, number[]>()
    private storedOrders = new Map<number, number[] | undefined>()

    arrangedHand(factionId: number, hand: readonly number[]): number[] {
        let order = this.handOrders.get(factionId)
        if (!order) {
            if (!this.storedOrders.has(factionId)) {
                this.storedOrders.set(factionId, loadHandOrder(this.game.id, factionId))
            }
            order = this.storedOrders.get(factionId)
        }
        return arranged(order, hand)
    }

    // Lays the hand out in the order given, the cards it holds now.
    arrangeHand(factionId: number, order: readonly number[]) {
        const laid = [...order]
        this.handOrders.set(factionId, laid)
        saveHandOrder(this.game.id, factionId, laid)
    }

    flatBoard: boolean = $derived(this.preferences.values.flatBoard)
    squareCards: boolean = $derived(this.preferences.values.squareCards)
    turnedBoard: boolean = $derived(this.preferences.values.turnedBoard)
    plainFaces: boolean = $derived(this.preferences.values.plainFaces)
    darkFaces: boolean = $derived(this.preferences.values.darkFaces)
    // The cards' faces: the tarot art, or the minimal faces, light or dark.
    faces: CardFaces = $derived(this.plainFaces ? (this.darkFaces ? 'dark' : 'light') : 'tarot')
    pipNames: boolean = $derived(this.preferences.values.pipNames)
    colourWash: boolean = $derived(this.preferences.values.colourWash)
    flatCoins: boolean = $derived(this.preferences.values.flatCoins)
    cornerIndices: boolean = $derived(this.preferences.values.cornerIndices)
    coinSize: number = $derived(this.preferences.values.coinSize)
    recentTurnMarks: boolean = $derived(this.preferences.values.recentTurns)
    // Every minion's targets offered at once, the minion acting picked (TARGET_FIRST, Judgement),
    // rather than the minion chosen first.
    autoMinions: boolean = $derived(this.preferences.values.autoMinions)

    view: BoardView = $derived(boardView(this.flatBoard))
    layout: CardLayout = $derived({
        ...cardLayout(this.squareCards, this.turnedBoard),
        dodge: minimalLook.dodge,
        plain: this.plainFaces
    })

    toggleFlatBoard() {
        this.preferences.set({ flatBoard: !this.flatBoard })
    }

    toggleSquareCards() {
        this.preferences.set({ squareCards: !this.squareCards })
    }

    toggleTurnedBoard() {
        this.preferences.set({ turnedBoard: !this.turnedBoard })
    }

    // The minimal faces in place of the tarot art, light or dark as last shown (light if never),
    // or the tarot art again.
    toggleMinimalFaces() {
        this.preferences.set({ plainFaces: !this.plainFaces })
    }

    // The minimal faces light or dark, or the tarot art again when those already shown are picked.
    pickMinimalFaces(faces: 'light' | 'dark') {
        if (this.faces === faces) this.preferences.set({ plainFaces: false })
        else this.preferences.set({ plainFaces: true, darkFaces: faces === 'dark' })
    }

    toggleColourWash() {
        this.preferences.set({ colourWash: !this.colourWash })
    }

    togglePipNames() {
        this.preferences.set({ pipNames: !this.pipNames })
    }

    toggleCornerIndices() {
        this.preferences.set({ cornerIndices: !this.cornerIndices })
    }

    toggleFlatCoins() {
        this.preferences.set({ flatCoins: !this.flatCoins })
    }

    setCoinSize(size: number) {
        this.preferences.set({ coinSize: size })
    }

    toggleRecentTurnMarks() {
        this.preferences.set({ recentTurns: !this.recentTurnMarks })
    }

    toggleAutoMinions() {
        this.preferences.set({ autoMinions: !this.autoMinions })
    }

    // ---- The card staged to play ----

    // A card of the hand tapped to play: it rises out of the hand and its powers are offered, but
    // it is sent only with the first thing done with it, a power used or skipped, the Fool's
    // turn-over or the High Priestess's draw, which carries it (`play`). Other players never see
    // a card tried and put back. It holds only in the state it was staged in.
    private staged: Stage | undefined = $state()

    stagedCard: number | undefined = $derived.by(() => {
        const staged = this.staged
        const state = this.gameState
        if (!staged || this.isViewingHistory || staged.playerId !== this.myPlayer?.id) {
            return undefined
        }
        if (staged.at !== state.actionCount || state.turn?.factionId !== staged.factionId) {
            return undefined
        }
        if (state.machineState !== MachineState.ChoosingOption) return undefined
        return state.faction(staged.factionId).holds(staged.cardId) ? staged.cardId : undefined
    })

    private readonly previewEngine = new GameEngine(this.runtime)

    // The shown state with the staged card played, and the actions that led there.
    private playPreview = $derived.by(() => {
        const cardId = this.stagedCard
        const staged = this.staged
        if (cardId === undefined || !staged) return undefined
        return this.withPlay(this.gameState, this.actions, staged.factionId, cardId)
    })

    // A state and its actions with a card of the hand played, worked out here by the engine.
    private withPlay(
        state: HydratedGnosticaGameState,
        actions: readonly GameAction[],
        factionId: number,
        cardId: number
    ) {
        const { game, perspective } = this.actionTarget
        const action = this.createPlayerAction(PlayCard, { factionId, cardId })
        try {
            const { processedActions, updatedState } = this.previewEngine.execute({
                action,
                state: state.dehydrate(),
                game,
                perspective
            })
            return {
                game,
                perspective,
                state: this.runtime.hydrator.hydrateState(updatedState),
                actions: [...actions, ...processedActions]
            }
        } catch {
            return undefined
        }
    }

    // Undo of the action that carried a card's play takes back only what was done with it: the
    // card, already seen, is staged again once the state before it shows, its powers offered as
    // before, and the next Undo puts it back. Kept until a state other than an Undo's shows (a
    // hosted Undo shows twice). A tap off puts the card down instead (`letGo`).
    private restaging: Stage | undefined

    override willUndo(action: GameAction) {
        super.willUndo(action)
        const putDown = this.putDownOnUndo
        this.putDownOnUndo = false
        this.restaging = undefined
        if (putDown || !carriesPlay(action) || action.index === undefined || !action.playerId)
            return
        if (!('factionId' in action) || typeof action.factionId !== 'number') return
        this.restaging = {
            playerId: action.playerId,
            factionId: action.factionId,
            cardId: action.play,
            at: action.index
        }
    }
    private putDownOnUndo = false

    // The card `to` shows staged once a change of `kind` leads there, if any: after an Undo of
    // the action that carried it, that card again (`restaging`); after a reconciliation that
    // leaves the position as it was, as when the host accepts the action before the card was
    // staged or the connection comes back, the card staged still.
    private stageFor(kind: string, to: HydratedGnosticaGameState): Stage | undefined {
        const stage =
            kind === 'undo' ? this.restaging : kind === 'reconciliation' ? this.staged : undefined
        if (!stage || to.actionCount !== stage.at) return undefined
        return stage.playerId === this.myPlayer?.id ? stage : undefined
    }

    // The stage the state being published keeps (`stageFor`), noted as the selections are let go.
    private keptStage: Stage | undefined

    // What the hand shows a change lead to: with the card the change leaves staged already out,
    // so it stays where it is rather than sinking and rising again.
    handTarget(kind: string, to: HydratedGnosticaGameState, toActions: readonly GameAction[]) {
        const stage = this.stageFor(kind, to)
        const staged = stage && this.withPlay(to, toActions, stage.factionId, stage.cardId)
        return staged
            ? { state: staged.state, actions: staged.actions }
            : { state: to, actions: [...toActions] }
    }

    // The state the turn's choices are made in, and the actions that led to it: the state shown,
    // with the staged card played.
    turnState: HydratedGnosticaGameState = $derived(this.playPreview?.state ?? this.gameState)
    turnActions: GameAction[] = $derived(this.playPreview?.actions ?? this.actions)

    private turnActionTypes: string[] = $derived.by(() => {
        const preview = this.playPreview
        const player = this.myPlayer
        if (!preview || !player) return this.validActionTypes
        try {
            return this.previewEngine.getValidActionTypesForPlayer(
                preview.game,
                preview.state,
                player.id,
                { perspective: preview.perspective }
            )
        } catch {
            return []
        }
    })

    // Whether a card of the hand may be staged now, in the state shown.
    private canStage: boolean = $derived(
        !this.isViewingHistory &&
            this.isMyTurn &&
            this.gameState.machineState === MachineState.ChoosingOption &&
            this.validActionTypes.includes(ActionType.PlayCard)
    )

    // Stages a card of the hand, or another in place of the one staged.
    private stage(cardId: number) {
        const faction = this.actingFaction
        const player = this.myPlayer
        if (!faction || !player || !this.canStage) return
        if (!this.gameState.faction(faction.id).holds(cardId)) return
        this.selectPlay({})
        this.handMotion.restage(() => {
            this.staged = {
                playerId: player.id,
                factionId: faction.id,
                cardId,
                at: this.gameState.actionCount
            }
        })
    }

    // Puts the staged card back in the hand.
    private unstage() {
        if (this.staged === undefined) return
        this.selectPlay({})
        this.handMotion.restage(() => (this.staged = undefined))
    }

    // ---- Who is acting ----

    myFactions: HydratedFaction[] = $derived(
        this.myPlayer ? this.turnState.factionsOf(this.myPlayer.id) : []
    )

    // What the turns since your own did on the board, to mark in each colour; nothing while the
    // marks are switched off.
    lastTurns: LastTurnMarks = $derived.by(() => {
        if (!this.recentTurnMarks) return NO_MARKS
        const turns = recentTurns(
            this.gameState.dehydrate(),
            this.actions,
            new Set(this.myFactions.map((faction) => faction.id)),
            this.gameState.factions.length
        )
        return lastTurnMarks(turns, this.gameState.board)
    })

    turnFaction: HydratedFaction | undefined = $derived(
        this.turnState.turn ? this.turnState.faction(this.turnState.turn.factionId) : undefined
    )

    // The colour the viewer acts for now: the one whose turn it is, or the first still to bid.
    actingFaction: HydratedFaction | undefined = $derived.by(() => {
        if (this.isViewingHistory || !this.isMyTurn) return undefined
        if (this.turnState.machineState === MachineState.Bidding) {
            return this.myFactions.find((faction) => faction.hasBid !== true)
        }
        const turn = this.turnFaction
        return turn && this.myFactions.some((faction) => faction.id === turn.id) ? turn : undefined
    })

    // The hand along the bottom of the table: the acting colour's, or the viewer's next.
    handOfTurn: HydratedFaction | undefined = $derived.by(() => {
        if (this.actingFaction) return this.actingFaction
        const turn = this.turnFaction
        if (turn && this.myFactions.some((faction) => faction.id === turn.id)) return turn
        return this.myFactions.find((faction) => faction.isActive()) ?? this.myFactions[0]
    })
    // Or another of the viewer's own colours, its hand looked at from the tabs over the hand
    // where the viewer plays more than one (two colours each): only to look at, until the
    // viewer goes back to it, the turn moves on, or the state shown changes.
    private lookedAt: { factionId: number; at: string } | undefined = $state()
    private get lookedAtKey(): string {
        return `${this.turnFaction?.id}:${this.gameState.machineState}:${this.isViewingHistory}`
    }
    shownHandFaction: HydratedFaction | undefined = $derived.by(() => {
        const looked = this.lookedAt
        if (looked && looked.at === this.lookedAtKey) {
            const faction = this.myFactions.find((mine) => mine.id === looked.factionId)
            if (faction && faction.id !== this.handOfTurn?.id) return faction
        }
        return this.handOfTurn
    })
    // Whether the hand shown is one only looked at, not the one in play.
    lookingAtOtherHand: boolean = $derived(
        this.shownHandFaction !== undefined && this.shownHandFaction.id !== this.handOfTurn?.id
    )

    showHand(factionId: number) {
        this.lookedAt =
            factionId === this.handOfTurn?.id ? undefined : { factionId, at: this.lookedAtKey }
    }

    private canAct(type: ActionType): boolean {
        return (
            !this.isViewingHistory &&
            this.isMyTurn &&
            this.actingFaction !== undefined &&
            this.turnActionTypes.includes(type)
        )
    }

    canBid = $derived(this.canAct(ActionType.Bid))
    canTakeBidCards = $derived(this.canAct(ActionType.TakeBidCards))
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

    // ---- Selections ----

    private selectionOwner: string | undefined = $state(undefined)
    private playSelection: PlaySelection = $state({})
    private pickSelection: PickSelection = $state({})
    private drawSelection: DrawSelection = $state({})

    private ownPlay: PlaySelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.playSelection : {}
    )
    private ownPicks: PickSelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.pickSelection : {}
    )
    private ownDraw: DrawSelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.drawSelection : {}
    )

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                PlayStageOrder,
                () => this.ownPlay,
                (s) => this.selectPlay(s)
            )
        )
        this.localSelections.register(
            undoableStagedSelection(
                PickStageOrder,
                () => this.ownPicks,
                (s) => this.selectPicks(s)
            )
        )
        this.localSelections.register(
            undoableStagedSelection(
                DrawStageOrder,
                () => this.ownDraw,
                (s) => this.selectDraw(s)
            )
        )
        // Undo puts a staged card back, once nothing chosen for it is left to take back.
        this.localSelections.register({
            hasManual: () => this.stagedCard !== undefined,
            undo: () => {
                if (this.stagedCard === undefined) return false
                this.unstage()
                return true
            },
            clear: () => (this.staged = undefined)
        })
    }

    override keepsLocalSelections({ kind }: PresentedTransition): boolean {
        const incoming = this.incomingGameState
        this.keptStage = incoming && this.stageFor(kind, incoming)
        return false
    }

    // While a new state is put on screen: whatever it moves has moved already, on the change's
    // timeline, or should not move at all, as on a silent swap; nothing by the hand eases to it
    // by a transition of its own.
    publishing = $state(false)

    override beforeNewState(transition: PresentedTransition) {
        super.beforeNewState(transition)
        if (this.keptStage) this.staged = { ...this.keptStage }
        this.keptStage = undefined
        if (transition.kind !== 'undo') this.restaging = undefined
        this.publishing = true
        void tick().then(() => (this.publishing = false))
    }

    private selectPlay(selection: PlaySelection) {
        this.selectionOwner = this.myPlayer?.id
        this.playSelection = selection
    }

    private selectPicks(selection: PickSelection) {
        this.selectionOwner = this.myPlayer?.id
        this.pickSelection = selection
    }

    private selectDraw(selection: DrawSelection) {
        this.selectionOwner = this.myPlayer?.id
        this.drawSelection = selection
    }

    currentPower: PowerKind | undefined = $derived(this.turnState.currentStep()?.step.kind)

    picks: number[] = $derived(chosenPicks(this.ownPicks))
    drawing: boolean = $derived(
        (this.canDraw && isDrawOpen(this.ownDraw)) ||
            this.turnState.machineState === MachineState.RefreshingFirst ||
            (this.canDraw && this.currentPower === PowerKind.Refresh)
    )

    // ---- The power being used ----

    uses: PowerUse[] = $derived(this.canUsePower ? legalUses(this.turnState) : [])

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
        this.autoMinions && this.currentPower !== undefined && TARGET_FIRST.has(this.currentPower)
    )

    // For a power offering its targets at once, the uses alike but for their minion, by the
    // key of the one standing for them all: the pyramid acted on itself where it is a minion
    // (a rod's minion moving itself), otherwise the largest, then the one on the most valuable
    // card, then the lowest.
    private alikeUses: ReadonlyMap<string, PowerUse[]> = $derived.by(() => {
        if (!this.targetFirst) return new Map()
        const groups = new Map<string, PowerUse[]>()
        for (const use of this.singleUses) {
            // What it acts on and where it goes are part of it: a rod's minions push their own
            // ways, and the Hermit's territory is the one its minion targets.
            const destination = destinationOf(this.turnState, use)
            const key = [
                targetOf(this.turnState, use),
                destination ? spaceKey(destination) : '',
                choiceKey(withoutMinion(use))
            ].join(' ')
            groups.set(key, [...(groups.get(key) ?? []), use])
        }
        const alike = new Map<string, PowerUse[]>()
        for (const uses of groups.values()) {
            const best = uses.reduce((held, use) => (this.actsBetter(use, held) ? use : held))
            alike.set(choiceKey(best), uses)
        }
        return alike
    })

    private distinctUses: PowerUse[] = $derived.by(() => {
        if (!this.targetFirst) return this.singleUses
        const keys = new Set(this.alikeUses.keys())
        const seen = new Set<string>()
        return this.singleUses.filter((use) => {
            const key = choiceKey(use)
            if (!keys.has(key) || seen.has(key)) return false
            seen.add(key)
            return true
        })
    })

    // The minion with the most pips, then the one on the most valuable card, then the lowest.
    private strongest(minionIds: number[]): number | undefined {
        const rank = (minion: number) => {
            const pyramid = this.turnState.board.pyramid(minion)
            const card = pyramid && this.turnState.board.territoryAt(pyramid)
            return [pieceSize(minion), card ? cardValue(card.cardId) : 0, -minion]
        }
        let best: number | undefined
        for (const minion of minionIds) {
            if (best === undefined) {
                best = minion
                continue
            }
            const a = rank(minion)
            const b = rank(best)
            const index = a.findIndex((value, at) => value !== b[at])
            if (index >= 0 && a[index]! > b[index]!) best = minion
        }
        return best
    }

    // Of two uses alike but for their minions: the one whose pyramid acted on is its own minion,
    // then the one with the larger minions, then on the more valuable cards, then the lowest.
    private actsBetter(use: PowerUse, than: PowerUse): boolean {
        const rank = (candidate: PowerUse) => {
            const minions = minionsOf(candidate)
            const acted = 'pieceId' in candidate ? candidate.pieceId : undefined
            const ranks = minions.map((minion) => {
                const pyramid = this.turnState.board.pyramid(minion)
                const card = pyramid && this.turnState.board.territoryAt(pyramid)
                return [
                    minion === acted ? 1 : 0,
                    pieceSize(minion),
                    card ? cardValue(card.cardId) : 0,
                    -minion
                ]
            })
            return [0, 1, 2, 3].map((at) => ranks.reduce((sum, rank) => sum + rank[at]!, 0))
        }
        const a = rank(use)
        const b = rank(than)
        for (let index = 0; index < a.length; index++) {
            if (a[index] !== b[index]) return a[index]! > b[index]!
        }
        return false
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

    // The minions able to act, whether or not one is to be chosen.
    private ableMinions: number[] = $derived([
        ...new Set(
            this.firstChoices
                .map((choice) => choice.minion)
                .filter((minion) => minion !== undefined)
        )
    ])

    // The minions with something to do; a step without a minion (the World) goes straight on.
    // Judgement's minion only sets how many cards it takes back, so with Auto-pick minions on
    // the one taking the most acts with no choice made.
    private pickedRecall: boolean = $derived(
        this.autoMinions && this.currentPower === PowerKind.Recall
    )

    minionChoices: number[] = $derived(this.pickedRecall ? [] : this.ableMinions)

    selectedMinion: number | undefined = $derived.by(() => {
        if (this.pickedRecall) return this.strongest(this.ableMinions)
        const minion = chosenMinion(this.ownPlay)
        if (minion !== undefined && this.minionChoices.includes(minion)) return minion
        // With Auto-pick minions off the player always chooses the minion, even a lone one.
        if (!this.autoMinions) return undefined
        const [only] = this.minionChoices
        return this.minionChoices.length === 1 ? only : undefined
    })

    private minionChoicesOf: Choice[] = $derived.by(() => {
        if (this.minionChoices.length === 0) return this.firstChoices
        const minion = this.selectedMinion
        return minion === undefined
            ? []
            : this.firstChoices.filter((choice) => choice.minion === minion)
    })

    targetChoices: ReadonlySet<string> = $derived(
        new Set(this.minionChoicesOf.map((choice) => choice.target))
    )

    selectedTarget: string | undefined = $derived.by(() => {
        const target = chosenTarget(this.ownPlay)
        if (target !== undefined && this.targetChoices.has(target)) return target
        return this.onlyTarget
    })

    // The one pyramid or space a chosen minion can act on, chosen with it so it needs no second
    // tap, as when the minion can only turn or move itself; or the one target of a power whose
    // minion only lends its reach. Not where a card is to be chosen, as the cards are offered
    // with the minion anyway.
    private onlyTarget: string | undefined = $derived.by(() => {
        if (this.selectedMinion === undefined && !this.targetFirst) return undefined
        const [only, ...more] = this.targetChoices
        if (only === undefined || more.length > 0) return undefined
        if (!only.startsWith('piece:') && !only.startsWith('space:')) return undefined
        return this.minionChoicesOf.some((choice) => choice.card !== undefined) ? undefined : only
    })

    // What the player may do first to the target chosen, one entry per use apart from
    // orientation.
    // What the target chosen offers. A pyramid standing on a space that is a target too offers
    // the territory's uses after its own: the pyramid covers the middle of the card, so a tap on
    // it is the likeliest way to pick either.
    private targetedChoices: Choice[] = $derived.by(() => {
        const target = this.selectedTarget
        if (target === undefined) return []
        const under = this.spaceUnder(target)
        const seen = new Map<string, Choice>()
        for (const wanted of [target, under]) {
            if (wanted === undefined) continue
            for (const choice of this.minionChoicesOf) {
                if (choice.target === wanted && !seen.has(choice.key)) seen.set(choice.key, choice)
            }
        }
        return [...seen.values()]
    })

    private spaceUnder(target: string): string | undefined {
        if (!target.startsWith('piece:')) return undefined
        const pyramid = this.turnState.board.pyramid(Number(target.slice('piece:'.length)))
        if (!pyramid) return undefined
        const space = spaceTargetKey(pyramid)
        return this.targetChoices.has(space) ? space : undefined
    }

    private chosenFirst: Choice | undefined = $derived.by(() => {
        const key = chosenChoice(this.ownPlay)
        const chosen = this.targetedChoices.find((choice) => choice.key === key)
        if (chosen) return chosen
        const [only] = this.targetedChoices
        // A card laid from the draw pile is drawn only by tapping the pile.
        return this.targetedChoices.length === 1 && only && !only.destination && !fromPile(only)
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
        const partner = chosenPartner(this.ownPlay)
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
        const groups = new Map<string, PowerUse[]>()
        for (const { use } of half.completions) {
            const destination = destinationOf(this.turnState, use)
            const key = [
                destination ? spaceKey(destination) : '',
                choiceKey(withoutMinion(use))
            ].join(' ')
            groups.set(key, [...(groups.get(key) ?? []), use])
        }
        const alike = new Map<string, PowerUse[]>()
        for (const uses of groups.values()) {
            const best = uses.reduce((held, use) => (this.actsBetter(use, held) ? use : held))
            alike.set(choiceKey(best), uses)
        }
        return alike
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
            if (choice.destination) destinations.set(spaceKey(choice.destination), choice)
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

    handChoices: ReadonlyMap<number, Choice> = $derived(cardMap(this.cardChoices, false))
    // Shown in a row of their own, as Judgement's picks are, in card order.
    discardChoices: ReadonlyMap<number, Choice> = $derived(cardMap(this.cardChoices, true))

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
        const card = chosenCard(this.ownPlay)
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
                ? 'a card from hand or discards'
                : fromHand
                  ? 'a card from hand'
                  : 'a card from discards'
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
            (choice) => !choice.destination && !fromPile(choice) && !this.byCard(choice)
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

    // Laying the top card of the draw pile on the target, chosen by tapping the pile.
    pileChoice: Choice | undefined = $derived(this.choices.find(fromPile))

    // The use chosen and ready to send but for its orientation.
    selectedChoice: Choice | undefined = $derived.by(() => {
        if (!this.selectedHalf) return this.chosenFirst
        const key = chosenFinish(this.ownPlay)
        const chosen = this.finishingChoices.find((choice) => choice.key === key)
        if (chosen) return chosen
        // The Sun's disc can only grow what its cup has just made, so it follows at once.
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
        const zodiac = state.turnFaction().zodiac
        return zodiac !== undefined && segmentPower(zodiac) === suitOf(use)
    }

    selectedCredit: number | undefined = $derived.by(() => {
        const credit = chosenCredit(this.ownPlay)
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
            (held, alike) => (held === undefined || this.actsBetter(alike, held) ? alike : held),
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
            this.selectPicks(
                withPicks(
                    this.ownPicks,
                    this.picks.filter((picked) => picked !== cardId)
                )
            )
        } else if (this.picks.length < this.recallLimit) {
            this.selectPicks(withPicks(this.ownPicks, [...this.picks, cardId]))
        }
    }

    recall() {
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
            const target = chosenTarget(this.ownPlay)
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

    // ---- Taps ----

    private get quiet(): boolean {
        return this.updatingVisibleState
    }

    tapPiece(pieceId: number) {
        if (this.quiet) return
        if (this.isChoosingOption) {
            if (this.orientable.has(pieceId)) this.selectPlay(withTarget({}, pieceKey(pieceId)))
            return
        }
        if (!this.canUsePower) return
        if (this.awaitingCredit) {
            if (this.creditChoices.includes(pieceId)) this.chooseCredit(pieceId)
            return
        }
        if (this.selectedHalf) {
            if (this.partnerChoices.includes(pieceId)) {
                this.selectPlay(withPartner(this.ownPlay, pieceId, 'manual'))
                this.commitIfReady()
            }
            return
        }
        const key = pieceKey(pieceId)
        // A target once the minion is chosen, or at once where no minion is to be chosen.
        const targeting = this.selectedMinion !== undefined || this.minionChoices.length === 0
        if (targeting && this.boardTargets.has(key)) {
            this.chooseTarget(key)
            return
        }
        if (this.minionChoices.includes(pieceId)) {
            this.selectPlay(withMinion({}, pieceId, 'manual'))
        }
    }

    tapSpace(space: Space) {
        if (this.quiet) return
        const key = spaceKey(space)
        if (this.isChoosingOption) {
            if (this.placeable.has(key)) {
                this.selectPlay(withTarget({}, spaceTargetKey(space)))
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
        let selection = this.ownPlay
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
        this.selectPlay(withCredit(selection, minion))
        this.commitIfReady()
    }

    private chooseTarget(target: string) {
        let selection = this.ownPlay
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.selectPlay(withTarget(selection, target))
        this.commitIfReady()
    }

    // A card that goes to several spaces, picked, or let go of by a second tap.
    private pickCard(cardId: number) {
        if (this.pickedCard === cardId) {
            this.selectPlay(withoutCard(this.ownPlay))
            return
        }
        let selection = this.ownPlay
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.selectPlay(withCard(selection, cardId))
    }

    // A card tapped in the hand or the discards chooses its use, and the target with it if none
    // was tapped.
    private chooseCard(choice: Choice) {
        if (this.selectedTarget !== undefined) {
            this.chooseChoice(choice.key)
            return
        }
        let selection = this.ownPlay
        if (this.selectedMinion !== undefined && chosenMinion(selection) === undefined) {
            selection = withMinion(selection, this.selectedMinion, 'auto')
        }
        this.selectPlay(withChoice(withTarget(selection, choice.target), choice.key, 'manual'))
        this.commitIfReady()
    }

    chooseChoice(key: string) {
        if (this.quiet || !this.choices.some((choice) => choice.key === key)) return
        if (this.selectedHalf) {
            let selection = this.ownPlay
            if (this.selectedPartner !== undefined && chosenPartner(selection) === undefined) {
                selection = withPartner(selection, this.selectedPartner, 'auto')
            }
            this.selectPlay(withFinish(selection, key))
        } else {
            this.selectPlay(withChoice(this.ownPlay, key, 'manual'))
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
            this.selectPicks(withPicks(this.ownPicks, picks))
            return
        }
        const handChoice = this.handChoices.get(cardId)
        if (handChoice) {
            this.chooseCard(handChoice)
        } else if (this.offeredHand.has(cardId)) {
            this.pickCard(cardId)
        } else if (this.canBid) {
            this.act(this.createPlayerAction(Bid, { factionId: faction.id, cardId }))
        } else if (cardId !== this.stagedCard) {
            this.stage(cardId)
        }
    }

    tapPoolCard(cardId: number) {
        if (this.quiet || !this.canTakeBidCards) return
        const room = this.actingFaction?.room() ?? 0
        if (this.picks.includes(cardId)) {
            this.selectPicks(
                withPicks(
                    this.ownPicks,
                    this.picks.filter((picked) => picked !== cardId)
                )
            )
        } else if (this.picks.length < room) {
            this.selectPicks(withPicks(this.ownPicks, [...this.picks, cardId]))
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
        this.selectDraw(opened(this.ownDraw))
    }

    // How many cards drawing now would bring the hand to six, after the picked discards.
    drawRoom: number = $derived.by(() => {
        const faction = this.actingFaction
        if (!faction) return 0
        const room = HAND_LIMIT - (faction.handCount - this.picks.length)
        return Math.min(room, this.turnState.drawableCount() + this.picks.length)
    })

    draw(drawCount: number) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.canDraw) return
        this.act(
            this.createPlayerAction(DrawCards, {
                factionId: faction.id,
                discards: this.picks,
                drawCount: Math.min(drawCount, this.drawRoom),
                revealsInfo: drawCount > 0
            })
        )
    }

    // What tapping the draw pile does now. Every draw is the player's own tap, on the pile or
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
        this.act(this.createPlayerAction(SkipPower, { factionId: faction.id, rest: false }))
    }

    zodiacOptions: number[] = $derived(
        this.canMoveZodiac && this.actingFaction ? zodiacChoices(this.actingFaction.zodiac) : []
    )

    moveZodiac(segment: number) {
        const faction = this.actingFaction
        if (this.quiet || !faction || !this.zodiacOptions.includes(segment)) return
        this.act(this.createPlayerAction(MoveZodiac, { factionId: faction.id, segment }))
    }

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
            hasManualStagedSelection(this.ownPlay, PlayStageOrder) ||
            hasManualStagedSelection(this.ownPicks, PickStageOrder) ||
            hasManualStagedSelection(this.ownDraw, DrawStageOrder)
        if (chosen) {
            this.selectPlay({})
            this.selectPicks({})
            this.selectDraw({})
        } else if (this.stagedCard !== undefined) {
            this.unstage()
        } else if (this.cardTaken !== undefined) {
            this.selectPlay({})
            this.putDownOnUndo = true
            void this.undoCommittedAction(this.cardTaken)
        }
    }

    // The action that took up the card whose powers are being used, if Undo can reach it.
    private cardTaken: GameAction | undefined = $derived.by(() => {
        if (this.turnState.machineState !== MachineState.UsingPowers) return undefined
        return this.undoableTargets.find(
            (action) =>
                action.type === ActionType.PlayCard ||
                action.type === ActionType.ActivateCard ||
                carriesPlay(action)
        )
    })

    // Puts the staged card back in the hand, as a drag of another card of the hand begins while
    // it is out, as a tap on that card would; a card dropped up out of the hand is then staged.
    putDownPlay() {
        if (this.quiet) return
        this.unstage()
    }

    // Cards in play, shown over the hand (model/inPlay).
    private inPlay: InPlay = $derived(inPlayOf(this.turnState, this.turnActions))

    cardsInPlay: number[] = $derived(this.inPlay.cards)

    // The card in play that the turn's colour played from its hand, at the bottom of the stack.
    playedFromHand: number | undefined = $derived(this.inPlay.played)

    // The discard pile as it shows, without the cards in play.
    shownDiscard: number[] = $derived(shownDiscardOf(this.turnState, this.inPlay))

    // Whether the card out of the hand may be put back: it is staged, none of its powers used.
    canTakeBackPlay: boolean = $derived(this.stagedCard !== undefined)

    // ---- Marks the board draws ----

    selectedPiece: number | undefined = $derived.by(() => {
        const target = this.selectedTarget ?? chosenTarget(this.ownPlay)
        if (target?.startsWith('piece:')) return Number(target.slice(6))
        return undefined
    })

    selectedSpace: string | undefined = $derived.by(() => {
        const stop = this.selectedHalf?.destination
        if (stop) return spaceKey(stop)
        const target = this.selectedTarget ?? chosenTarget(this.ownPlay)
        if (target?.startsWith('space:')) return target.slice(6)
        return undefined
    })

    // Spaces the board must draw to mark beyond those in play: a first rod's stop in the void,
    // and places a pyramid may be sent.
    markedSpaces: Space[] = $derived([
        ...(this.selectedHalf?.destination ? [this.selectedHalf.destination] : []),
        ...[...this.destinationChoices.values()].flatMap((choice) =>
            choice.destination ? [choice.destination] : []
        )
    ])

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

    // A minion stays marked while its target is chosen: one the player chose, even alone, or one
    // of several.
    markedMinion: number | undefined = $derived(
        this.canUsePower && (this.minionChoices.length > 1 || !this.targetFirst)
            ? this.selectedMinion
            : undefined
    )

    // Hand cards the player may tap now.
    playableCards: ReadonlySet<number> = $derived.by(() => {
        const hand = this.actingFaction?.hand ?? []
        if (this.drawing || this.canBid || (this.canPlay && this.isChoosingOption)) {
            return new Set(hand)
        }
        if (this.canTakeBackPlay) return new Set(hand)
        return this.offeredHand
    })

    isOwnPiece(pieceId: number): boolean {
        return this.myFactions.some((faction) => faction.id === pieceFaction(pieceId))
    }

    private act(action: Parameters<typeof this.applyAction>[0]) {
        this.sending = true
        const staged = this.stagedCard
        const carried =
            staged !== undefined && CARRIERS.has(action.type) ? { ...action, play: staged } : action
        void this.applyAction(carried).finally(() => {
            this.sending = false
        })
    }

    private sending = $state(false)
    // Whether the player is choosing: nothing of theirs on its way, and nothing playing out.
    choosing: boolean = $derived(!this.sending && !this.updatingVisibleState)
}

// A card of the hand staged to play (GnosticaGameSession.stagedCard): by whom, for which colour,
// and the state it was staged in, by its action count.
type Stage = { playerId: string; factionId: number; cardId: number; at: number }

// What is done first with a staged card, which sends it (`stagedCard`).
const CARRIERS: ReadonlySet<string> = new Set([
    ActionType.UsePower,
    ActionType.SkipPower,
    ActionType.TurnOverCard,
    ActionType.DrawCards
])

function cardMap(choices: Choice[], fromDiscard: boolean): ReadonlyMap<number, Choice> {
    return new Map(
        choices
            .filter((choice) => (choice.fromDiscard === true) === fromDiscard)
            .flatMap((choice) =>
                choice.card === undefined ? [] : [[choice.card, choice] as const]
            )
            .sort(([a], [b]) => a - b)
    )
}

function fromPile(choice: Choice): boolean {
    return choice.use?.kind === UseKind.CreateTerritory && choice.use.fromDrawPile === true
}

// A card named in a sentence: "the Queen of Cups", or a major's own name, "The Chariot".
