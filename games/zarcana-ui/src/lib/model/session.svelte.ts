import {
    GameSession,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import { undoableStagedSelection } from '@tabletop/frontend-components'
import { type Facing, type Space, spaceOf } from '@tabletop/card-territory'
import {
    boardView,
    type BoardView,
    cardLayout,
    type CardLayout,
    LayoutMemory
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
    UsePower,
    type ZarcanaPreferences,
    ZarcanaPreferenceDefinition,
    type ZarcanaProjectedState
} from '@tabletop/zarcana'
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

export class ZarcanaGameSession extends GameSession<
    ZarcanaProjectedState,
    HydratedZarcanaGameState
> {
    readonly preferences: TitlePreferences<typeof ZarcanaPreferences> = this.createPreferences(
        ZarcanaPreferenceDefinition
    )

    // Where each space's pyramids were last laid out on the board shown, for this visit only.
    readonly layouts = new LayoutMemory()

    flatBoard: boolean = $derived(this.preferences.values.flatBoard)
    squareCards: boolean = $derived(this.preferences.values.squareCards)
    turnedBoard: boolean = $derived(this.preferences.values.turnedBoard)
    view: BoardView = $derived(boardView(this.flatBoard))
    layout: CardLayout = $derived(cardLayout(this.squareCards, this.turnedBoard))

    toggleFlatBoard() {
        this.preferences.set({ flatBoard: !this.flatBoard })
    }

    toggleSquareCards() {
        this.preferences.set({ squareCards: !this.squareCards })
    }

    toggleTurnedBoard() {
        this.preferences.set({ turnedBoard: !this.turnedBoard })
    }

    // ---- Who is acting ----

    myFaction: HydratedFaction | undefined = $derived.by(() => {
        const playerId = this.myPlayer?.id
        return this.gameState.factions.find((faction) => faction.playerId === playerId)
    })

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
        if (this.canPlay && faction) {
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

    // The spaces and pyramids marked as choices.
    spaceTargets: ReadonlySet<string> = $derived.by(() => {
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
            if (this.spaceTargets.has(key)) this.chooseTarget(key)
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

    letGo() {
        if (this.canUsePower) this.selectPlay({})
    }

    // The power the turn is using now, for the panel.
    currentPower: Power | undefined = $derived(this.gameState.currentFrame()?.power)

    isChoosingOption: boolean = $derived(
        this.gameState.machineState === MachineState.ChoosingOption
    )

    ownsPiece(pieceId: number): boolean {
        return this.myFaction !== undefined && STOCK.factionOf(pieceId) === this.myFaction.id
    }

    private act(action: Parameters<typeof this.applyAction>[0]) {
        this.sending = true
        void this.applyAction(action).finally(() => {
            this.sending = false
        })
    }

    private sending = $state(false)
    // Whether the player is choosing: nothing of theirs on its way, and nothing playing out.
    choosing: boolean = $derived(!this.sending && !this.updatingVisibleState)
}
