import {
    GameSession,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import { hasManualStagedSelection, undoableStagedSelection } from '@tabletop/frontend-components'
import type { Color, GameAction } from '@tabletop/common'
import { type Facing, FACINGS, type Space, spaceOf } from '@tabletop/card-territory'
import {
    CardTableSession,
    type CardPool,
    type DeckAction,
    type FacingChoice,
    type InPlay,
    type PowerScene,
    type PowerShow,
    pyramidPlayerColorPalette,
    type TableBoard
} from '@tabletop/card-territory-ui'
import {
    ActionType,
    ActivateTerritory,
    Bid,
    CallEnd,
    DiscardForWild,
    DRAW_OPTION,
    DrawCards,
    type HydratedFaction,
    HydratedActivateTerritory,
    type HydratedZarcanaGameState,
    isFaceDown,
    isPayTribute,
    isRevealBids,
    isBid,
    isActivateTerritory,
    isPlayCard,
    isScoreGame,
    isUsePower,
    legalUses,
    MachineState,
    Pass,
    PayTribute,
    PlayCard,
    Power,
    revealsCards,
    Reorient,
    sameSuit,
    SkipPower,
    Start,
    STOCK,
    TurnOverCard,
    UseKind,
    UsePower,
    type ZarcanaPreferences,
    ZarcanaPreferenceDefinition,
    type ZarcanaProjectedState
} from '@tabletop/zarcana'
import { faceDownKey } from '$lib/board/cardFaces.js'
import { powerShowOf } from '$lib/board/powerShow.js'
import { inPlayOf } from './inPlay.js'
import { pieceKey, spaceKey, type UseChoice, useChoice } from './useChoices.js'
import {
    chosenFacings,
    chosenMinion,
    chosenPiece,
    chosenPicks,
    chosenTarget,
    type PickSelection,
    PickStageOrder,
    type PlaySelection,
    PlayStageOrder,
    type TurnSelection,
    TurnStageOrder,
    withFacings,
    withMinion,
    withPicks,
    withPiece,
    withTarget
} from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<ZarcanaProjectedState, HydratedZarcanaGameState>
>[0]

// What the hand's cards are being picked for.
export type PickMode = 'bid' | 'wild' | 'tribute'

export class ZarcanaGameSession extends CardTableSession<
    ZarcanaProjectedState,
    HydratedZarcanaGameState
> {
    readonly preferences: TitlePreferences<typeof ZarcanaPreferences> = this.createPreferences(
        ZarcanaPreferenceDefinition
    )

    protected viewPreferences() {
        return this.preferences
    }

    // ---- Who is acting ----

    myFaction: HydratedFaction | undefined = $derived.by(() => {
        const playerId = this.myPlayer?.id
        return this.gameState.factions.find((faction) => faction.playerId === playerId)
    })

    myFactions: HydratedFaction[] = $derived(this.myFaction ? [this.myFaction] : [])

    // The viewer's colour while it may act: its turn, its bid, or its tribute to pay.
    actingFaction: HydratedFaction | undefined = $derived(
        !this.isViewingHistory &&
            this.myPlayer !== undefined &&
            this.gameState.activePlayerIds.includes(this.myPlayer.id)
            ? this.myFaction
            : undefined
    )

    // Each player has one colour, so the hand shown is always theirs.
    handOfTurn: HydratedFaction | undefined = $derived(this.myFaction)
    shownHandFaction: HydratedFaction | undefined = $derived(this.myFaction)
    readonly lookingAtOtherHand = false

    showHand(_factionId: number) {}

    factionLabel(factionId: number): string {
        return this.factionName(factionId)
    }

    swatchOf(color: Color): string {
        return pyramidPlayerColorPalette[color]?.fill ?? color
    }

    turnFaction: HydratedFaction | undefined = $derived(
        this.gameState.turn ? this.gameState.faction(this.gameState.turn.factionId) : undefined
    )

    private canAct(type: ActionType): boolean {
        return (
            !this.isViewingHistory &&
            this.myPlayer !== undefined &&
            this.gameState.activePlayerIds.includes(this.myPlayer.id) &&
            this.validActionTypes.includes(type)
        )
    }

    canBid = $derived(this.canAct(ActionType.Bid))
    canStart = $derived(this.canAct(ActionType.Start))
    canPlay = $derived(this.canAct(ActionType.PlayCard))
    canActivate = $derived(this.canAct(ActionType.ActivateTerritory))
    canWild = $derived(this.canAct(ActionType.DiscardForWild))
    canReorient = $derived(this.canAct(ActionType.Reorient))
    canDraw = $derived(this.canAct(ActionType.DrawCards))
    canPass = $derived(this.canAct(ActionType.Pass))
    canCallEnd = $derived(this.canAct(ActionType.CallEnd))
    canUsePower = $derived(this.canAct(ActionType.UsePower))
    canSkip = $derived(this.canAct(ActionType.SkipPower))
    canTurnOver = $derived(this.canAct(ActionType.TurnOverCard))
    canPayTribute = $derived(this.canAct(ActionType.PayTribute))

    // ---- Selections ----

    private selectionOwner: string | undefined = $state(undefined)
    private playSelection: PlaySelection = $state({})
    private pickSelection: PickSelection = $state({})
    private turnSelection: TurnSelection = $state({})
    // The option the hand's cards or the pyramids are being picked for, set by the panel.
    private chosenMode: PickMode | 'reorient' | undefined = $state(undefined)

    private ownPlay: PlaySelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.playSelection : {}
    )
    private ownPicks: PickSelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.pickSelection : {}
    )
    private ownTurns: TurnSelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.turnSelection : {}
    )

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                PlayStageOrder,
                () => this.ownPlay,
                (selection) => this.selectPlay(selection)
            )
        )
        this.localSelections.register(
            undoableStagedSelection(
                PickStageOrder,
                () => this.ownPicks,
                (selection) => this.selectPicks(selection)
            )
        )
        this.localSelections.register(
            undoableStagedSelection(
                TurnStageOrder,
                () => this.ownTurns,
                (selection) => this.selectTurns(selection)
            )
        )
    }

    override keepsLocalSelections(_transition: PresentedTransition): boolean {
        return false
    }

    override beforeNewState(transition: PresentedTransition) {
        super.beforeNewState(transition)
        this.clearSelections()
    }

    private clearSelections() {
        this.playSelection = {}
        this.pickSelection = {}
        this.turnSelection = {}
        this.chosenMode = undefined
    }

    private selectPlay(selection: PlaySelection) {
        this.selectionOwner = this.myPlayer?.id
        this.playSelection = selection
    }

    private selectPicks(selection: PickSelection) {
        this.selectionOwner = this.myPlayer?.id
        this.pickSelection = selection
    }

    private selectTurns(selection: TurnSelection) {
        this.selectionOwner = this.myPlayer?.id
        this.turnSelection = selection
    }

    // ---- Picking cards from the hand ----

    pickMode: PickMode | undefined = $derived.by(() => {
        if (this.canBid) return 'bid'
        if (this.canPayTribute) return 'tribute'
        if (this.chosenMode === 'wild' && this.canWild) return 'wild'
        return undefined
    })

    picks: number[] = $derived(this.pickMode ? chosenPicks(this.ownPicks) : [])

    // How many cards the pick needs.
    pickCount: number = $derived.by(() => {
        if (this.pickMode === 'bid') return 1
        if (this.pickMode === 'wild') return 2
        const tribute = this.gameState.tribute
        if (this.pickMode === 'tribute' && tribute && this.myFaction) {
            return Math.min(tribute.count, this.myFaction.handCount)
        }
        return 0
    })

    pickable(cardId: number): boolean {
        if (!this.pickMode) return false
        if (this.picks.includes(cardId)) return true
        if (this.picks.length >= this.pickCount) return false
        const [first] = this.picks
        return this.pickMode !== 'wild' || first === undefined || sameSuit(first, cardId)
    }

    startWild() {
        this.clearSelections()
        this.chosenMode = 'wild'
    }

    startReorient() {
        this.clearSelections()
        this.chosenMode = 'reorient'
    }

    cancelMode() {
        this.clearSelections()
    }

    tapHandCard(cardId: number) {
        if (!this.choosing) return
        if (this.pickMode) {
            const picks = this.picks.includes(cardId)
                ? this.picks.filter((pick) => pick !== cardId)
                : this.pickable(cardId)
                  ? [...this.picks, cardId]
                  : this.picks
            this.selectPicks(withPicks(this.ownPicks, picks))
            return
        }
        const faction = this.myFaction
        if (this.canTakeBackPlay && !this.cardsInPlay.includes(cardId)) {
            void this.swapPlay(cardId)
        } else if (this.canPlay && faction) {
            this.act(this.createPlayerAction(PlayCard, { factionId: faction.id, cardId }))
        }
    }

    bid(holdBack: boolean) {
        const faction = this.myFaction
        const [cardId] = this.picks
        if (!faction || !this.canBid) return
        this.act(
            this.createPlayerAction(Bid, {
                factionId: faction.id,
                ...(holdBack || cardId === undefined ? {} : { cardId })
            })
        )
    }

    discardForWild() {
        const faction = this.myFaction
        if (!faction || this.picks.length !== 2) return
        this.act(
            this.createPlayerAction(DiscardForWild, { factionId: faction.id, cardIds: this.picks })
        )
    }

    payTribute() {
        const faction = this.myFaction
        if (!faction || this.picks.length !== this.pickCount || this.pickCount === 0) return
        this.act(
            this.createPlayerAction(PayTribute, {
                factionId: faction.id,
                cardIds: this.picks,
                revealsInfo: true
            })
        )
    }

    // ---- Simple options ----

    drawRoom: number = $derived.by(() => {
        const faction = this.myFaction
        if (!faction) return 0
        return Math.min(
            DRAW_OPTION,
            this.gameState.handRoom(faction.id),
            this.gameState.drawableCount()
        )
    })

    draw(count: number) {
        const faction = this.myFaction
        if (!faction || !this.canDraw) return
        this.act(
            this.createPlayerAction(DrawCards, { factionId: faction.id, count, revealsInfo: true })
        )
    }

    pass() {
        const faction = this.myFaction
        if (faction && this.canPass)
            this.act(this.createPlayerAction(Pass, { factionId: faction.id }))
    }

    callEnd() {
        const faction = this.myFaction
        if (faction && this.canCallEnd) {
            this.act(this.createPlayerAction(CallEnd, { factionId: faction.id }))
        }
    }

    skipPower() {
        const faction = this.myFaction
        if (faction && this.canSkip) {
            this.act(this.createPlayerAction(SkipPower, { factionId: faction.id }))
        }
    }

    turnOver() {
        const faction = this.myFaction
        if (faction && this.canTurnOver) {
            this.act(
                this.createPlayerAction(TurnOverCard, { factionId: faction.id, revealsInfo: true })
            )
        }
    }

    // ---- Reorienting ----

    reorienting: boolean = $derived(this.chosenMode === 'reorient' && this.canReorient)

    turnedPiece: number | undefined = $derived(
        this.reorienting ? chosenPiece(this.ownTurns) : undefined
    )

    newFacings: { pieceId: number; facing: Facing }[] = $derived(
        this.reorienting ? chosenFacings(this.ownTurns) : []
    )

    // How each of the player's pyramids would point once the facings chosen are sent.
    facingOf(pieceId: number, facing: Facing): Facing {
        return this.newFacings.find((change) => change.pieceId === pieceId)?.facing ?? facing
    }

    setFacing(facing: Facing | undefined) {
        const pieceId = this.turnedPiece
        if (pieceId === undefined) return
        const piece = this.gameState.board.pyramid(pieceId)
        const others = this.newFacings.filter((change) => change.pieceId !== pieceId)
        const facings =
            facing === undefined || facing === piece?.facing
                ? others
                : [...others, { pieceId, facing }]
        this.selectTurns(withFacings({}, facings))
    }

    sendReorient() {
        const faction = this.myFaction
        if (!faction || this.newFacings.length === 0) return
        this.act(
            this.createPlayerAction(Reorient, { factionId: faction.id, facings: this.newFacings })
        )
    }

    // ---- Using a power ----

    choices: UseChoice[] = $derived.by(() => {
        if (!this.canUsePower) return []
        const state = this.gameState
        return [...legalUses(state)].map((use) =>
            useChoice(state, use, (id) => this.factionName(id))
        )
    })

    factionName(factionId: number): string {
        return this.getPlayerName(this.gameState.faction(factionId).playerId)
    }

    // The pyramids that could use the power, and the one chosen, or the only one.
    minionChoices: number[] = $derived([
        ...new Set(
            this.choices.flatMap((choice) =>
                choice.minionId === undefined ? [] : [choice.minionId]
            )
        )
    ])

    selectedMinion: number | undefined = $derived.by(() => {
        const chosen = chosenMinion(this.ownPlay)
        if (chosen !== undefined && this.minionChoices.includes(chosen)) return chosen
        return this.minionChoices.length === 1 ? this.minionChoices[0] : undefined
    })

    // The uses open with the minion chosen, and those needing no minion (the World's copy).
    private openChoices: UseChoice[] = $derived(
        this.choices.filter(
            (choice) => choice.minionId === undefined || choice.minionId === this.selectedMinion
        )
    )

    targetChoices: ReadonlySet<string> = $derived(
        new Set(this.openChoices.flatMap((choice) => (choice.target ? [choice.target] : [])))
    )

    selectedTarget: string | undefined = $derived.by(() => {
        const chosen = chosenTarget(this.ownPlay)
        return chosen !== undefined && this.targetChoices.has(chosen) ? chosen : undefined
    })

    // What the panel lists: the uses on the target chosen, or those that need none.
    listedChoices: UseChoice[] = $derived(
        this.selectedTarget
            ? this.openChoices.filter((choice) => choice.target === this.selectedTarget)
            : this.openChoices.filter((choice) => choice.target === undefined)
    )

    chooseUse(choice: UseChoice) {
        const faction = this.myFaction
        if (!faction || !this.canUsePower) return
        const reveals = revealsCards(this.gameState, choice.use)
        this.act(
            this.createPlayerAction(UsePower, {
                factionId: faction.id,
                use: choice.use,
                ...(reveals ? { revealsInfo: true } : {})
            })
        )
    }

    private chooseTarget(target: string) {
        const choices = this.openChoices.filter((choice) => choice.target === target)
        const [only] = choices
        if (choices.length === 1 && only) {
            this.chooseUse(only)
            return
        }
        this.selectPlay(withTarget(this.ownPlay, target))
    }

    // ---- The board ----

    activatable: ReadonlySet<string> = $derived.by(() => {
        const faction = this.myFaction
        if (!faction || !this.canActivate || this.chosenMode) return new Set()
        return new Set(
            this.gameState.board.territories
                .filter((territory) =>
                    HydratedActivateTerritory.canActivate(this.gameState, faction.id, territory)
                )
                .map(spaceKey)
        )
    })

    startable: ReadonlySet<string> = $derived(
        this.canStart ? new Set(this.gameState.board.territories.map(spaceKey)) : new Set()
    )

    // The spaces and pyramids marked as choices, the spaces by their choice keys.
    private spaceChoices: ReadonlySet<string> = $derived.by(() => {
        if (this.canUsePower) {
            const marked = this.selectedMinion === undefined && this.minionChoices.length > 0
            return new Set([...this.targetChoices].filter((key) => key.startsWith('s') && !marked))
        }
        return new Set([...this.activatable, ...this.startable])
    })

    pieceTargets: ReadonlySet<number> = $derived.by(() => {
        if (this.canUsePower) {
            if (this.selectedMinion === undefined) return new Set(this.minionChoices)
            return new Set(
                [...this.targetChoices]
                    .filter((key) => key.startsWith('p'))
                    .map((key) => Number(key.slice(1)))
            )
        }
        if (this.reorienting && this.myFaction) {
            return new Set(
                this.gameState.board.piecesOf(this.myFaction.id).map((piece) => piece.id)
            )
        }
        return new Set()
    })

    selectedPiece: number | undefined = $derived(this.turnedPiece ?? this.selectedMinion)

    tapPiece(pieceId: number) {
        if (!this.choosing) return
        if (this.reorienting) {
            this.selectTurns(withPiece(this.ownTurns, pieceId))
            return
        }
        if (!this.canUsePower) {
            const piece = this.gameState.board.pyramid(pieceId)
            if (piece) this.tapSpace(spaceOf(piece))
            return
        }
        if (this.selectedMinion === undefined && this.minionChoices.includes(pieceId)) {
            this.selectPlay(withMinion(this.ownPlay, pieceId, 'manual'))
            return
        }
        const key = pieceKey(pieceId)
        if (this.targetChoices.has(key)) {
            this.chooseTarget(key)
            return
        }
        if (this.minionChoices.includes(pieceId)) {
            this.selectPlay(withMinion({}, pieceId, 'manual'))
            return
        }
        const piece = this.gameState.board.pyramid(pieceId)
        if (piece) this.tapSpace(spaceOf(piece))
    }

    tapSpace(space: Space) {
        if (!this.choosing) return
        const key = spaceKey(space)
        const faction = this.myFaction
        if (!faction) return
        if (this.canUsePower) {
            if (this.spaceChoices.has(key)) this.chooseTarget(key)
            return
        }
        if (this.startable.has(key)) {
            this.act(this.createPlayerAction(Start, { factionId: faction.id, ...spaceOf(space) }))
            return
        }
        if (this.activatable.has(key)) {
            this.act(
                this.createPlayerAction(ActivateTerritory, {
                    factionId: faction.id,
                    ...spaceOf(space)
                })
            )
        }
    }

    // A tap away from every choice lets go of the minion or target chosen; with nothing chosen,
    // it puts down the card whose power is being used, as in every card-territory title.
    letGo() {
        if (!this.choosing) return
        if (hasManualStagedSelection(this.ownPlay, PlayStageOrder)) {
            this.selectPlay({})
            return
        }
        this.putDownTakenCard()
    }

    // ---- Playing from the hand: what the shared session asks ----

    protected playedCardOf(action: GameAction): number | undefined {
        return isPlayCard(action) ? action.cardId : undefined
    }

    protected playUnused(cardId: number): boolean {
        const frame = this.gameState.currentFrame()
        return frame?.cardId === cardId && frame.used === 0
    }

    protected playActionFor(cardId: number) {
        const faction = this.myFaction
        if (!faction || !this.canPlay || !faction.hand?.includes(cardId)) return undefined
        return this.createPlayerAction(PlayCard, { factionId: faction.id, cardId })
    }

    protected clearPlay() {
        this.selectPlay({})
    }

    protected takesCard(action: GameAction): boolean {
        return isPlayCard(action) || isActivateTerritory(action)
    }

    protected get usingCardPowers(): boolean {
        return this.gameState.machineState === MachineState.UsingPowers
    }

    // The power the turn is using now, for the panel.
    currentPower: Power | undefined = $derived(this.gameState.currentFrame()?.power)

    isChoosingOption: boolean = $derived(
        this.gameState.machineState === MachineState.ChoosingOption
    )

    ownsPiece(pieceId: number): boolean {
        return this.myFaction !== undefined && STOCK.factionOf(pieceId) === this.myFaction.id
    }

    // ---- What the shared hand and piles read ----

    inPlayOf(state: HydratedZarcanaGameState, actions: readonly GameAction[]): InPlay {
        return inPlayOf(state, actions)
    }

    private inPlay: InPlay = $derived(this.inPlayOf(this.gameState, this.actions))

    cardsInPlay: number[] = $derived(this.inPlay.cards)

    boardCardIds(state: HydratedZarcanaGameState): number[] {
        return this.boardOf(state).territories.map((territory) => territory.cardId)
    }

    // Justice trades hands.
    tradeIn(action: GameAction): { factionId: number; withId: number } | undefined {
        if (!isUsePower(action) || action.use.kind !== UseKind.Trade) return undefined
        return { factionId: action.factionId, withId: action.use.factionId }
    }

    poolOf(_state: HydratedZarcanaGameState): CardPool | undefined {
        return undefined
    }

    // Hand cards the player may tap now: those that may be picked, or any to play.
    tappableHand: ReadonlySet<number> = $derived.by(() => {
        const hand = this.myFaction?.hand ?? []
        if (!this.choosing) return new Set()
        if (this.pickMode) return new Set(hand.filter((cardId) => this.pickable(cardId)))
        if (this.canPlay) return new Set(hand)
        return new Set()
    })
    // Raised above the rest: the cards that may be picked for a bid, a tribute or a wild power.
    offeredHand: ReadonlySet<number> = $derived(
        this.pickMode ? this.tappableHand : new Set<number>()
    )
    readonly offeredDiscards: ReadonlySet<number> = new Set()
    readonly pickedCard = undefined
    readonly recallLimit = 0
    readonly canTakePool = false

    deckAction: DeckAction = $derived(
        this.canTurnOver ? 'turnOver' : this.canDraw && this.drawRoom > 0 ? 'draw' : undefined
    )

    tapDeck() {
        if (this.deckAction === 'turnOver') this.turnOver()
        else if (this.deckAction === 'draw') this.draw(this.drawRoom)
    }

    cardLetter(_cardId: number, _fromDiscard?: boolean): string | undefined {
        return undefined
    }

    tapDiscard(_cardId: number) {}

    tapPoolCard(_cardId: number) {}

    // ---- What the shared board reads ----

    // The top card of each space: face up, or a face-down card by its own key.
    boardOf(state: ZarcanaProjectedState): TableBoard {
        return {
            territories: state.board.territories.flatMap((territory) => {
                const top = territory.layers.at(-1)
                if (top === undefined) return []
                const cardId = isFaceDown(top) ? faceDownKey(top.hiddenId) : top
                return [{ x: territory.x, y: territory.y, cardId }]
            }),
            pyramids: state.board.pyramids
        }
    }

    pieceFactionOf(pieceId: number): number {
        return STOCK.factionOf(pieceId)
    }

    pieceSizeOf(pieceId: number) {
        return STOCK.sizeOf(pieceId)
    }

    // A turn is the actions its colour takes: bids, the bids shown, a tribute paid to the colour
    // whose turn it is and the scoring take none.
    override actionFactionOf(action: GameAction): number | undefined {
        if (isBid(action) || isRevealBids(action) || isPayTribute(action) || isScoreGame(action)) {
            return undefined
        }
        return super.actionFactionOf(action)
    }

    powerShowOf(
        action: GameAction,
        scene: PowerScene<HydratedZarcanaGameState>
    ): PowerShow | undefined {
        return powerShowOf(action, scene)
    }

    spaceTargets: ReadonlySet<string> = $derived(
        new Set([...this.spaceChoices].map((key) => key.slice(1)))
    )

    selectedSpace: string | undefined = $derived(
        this.selectedTarget?.startsWith('s') ? this.selectedTarget.slice(1) : undefined
    )

    // Every space a choice is on, so those past the board's edge are drawn too.
    markedSpaces: Space[] = $derived(
        [...this.spaceChoices].map((key) => {
            const [x = 0, y = 0] = key.slice(1).split(',').map(Number)
            return { x, y }
        })
    )

    markedMinion: number | undefined = $derived(
        this.canUsePower && this.minionChoices.length > 1 ? this.selectedMinion : undefined
    )

    readonly cardSpaces: ReadonlyMap<string, string> = new Map()

    // The pyramid being turned, while the player turns their pyramids.
    facingFor: FacingChoice | undefined = $derived.by(() => {
        const pieceId = this.turnedPiece
        const piece = pieceId === undefined ? undefined : this.gameState.board.pyramid(pieceId)
        return piece ? { pieceId: piece.id, space: spaceOf(piece), required: false } : undefined
    })
    readonly facingOptional = true
    readonly facingChoices: readonly Facing[] = FACINGS

    chooseFacing(facing: Facing | undefined) {
        this.setFacing(facing)
    }
}
