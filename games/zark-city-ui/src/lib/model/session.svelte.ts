import {
    GameSession,
    getStagedSelectionValue,
    type PresentedTransition,
    pushStagedSelectionValue,
    setStagedSelectionValue,
    type StagedSelectionState,
    type TitlePreferences,
    undoableStagedSelection
} from '@tabletop/frontend-components'
import {
    isConnected,
    neighbours,
    PyramidSize,
    PYRAMID_SIZES,
    resized,
    sameSpace,
    type Space,
    spaceOf
} from '@tabletop/card-territory'
import {
    boardView,
    type BoardView,
    cardLayoutOf,
    type CardLayout,
    LayoutMemory,
    PLAYING_CARD,
    SQUARE_CARD
} from '@tabletop/card-territory-ui'
import {
    ActionType,
    Attack,
    attackPoints,
    Bid,
    biddable,
    Build,
    Discard,
    DrawCard,
    DrawMore,
    drawsChange,
    Fly,
    Grow,
    Hatch,
    type HydratedFaction,
    type HydratedZarkCityGameState,
    isAce,
    isNumberCard,
    Move,
    paysFor,
    PlaceStarter,
    Spawn,
    STOCK,
    type ZarkCityPreferences,
    ZarkCityPreferenceDefinition,
    type ZarkCityProjectedState
} from '@tabletop/zark-city'

type SessionOptions = ConstructorParameters<
    typeof GameSession<ZarkCityProjectedState, HydratedZarkCityGameState>
>[0]

// What the player is part way through choosing: cards picked from the hand, a pyramid of theirs,
// a card to fly from, or an attack's target.
type ChoiceValues = { cards: number[]; piece: number; from: string; victim: number }
type ChoiceSelection = StagedSelectionState<ChoiceValues>
const ChoiceOrder = [
    'cards',
    'piece',
    'from',
    'victim'
] as const satisfies readonly (keyof ChoiceValues)[]

export function spaceKey(space: Space): string {
    return `${space.x},${space.y}`
}

function parseKey(key: string): Space {
    const [x = 0, y = 0] = key.split(',').map(Number)
    return { x, y }
}

export class ZarkCityGameSession extends GameSession<
    ZarkCityProjectedState,
    HydratedZarkCityGameState
> {
    readonly preferences: TitlePreferences<typeof ZarkCityPreferences> = this.createPreferences(
        ZarkCityPreferenceDefinition
    )

    readonly layouts = new LayoutMemory()

    flatBoard: boolean = $derived(this.preferences.values.flatBoard)
    tallCards: boolean = $derived(this.preferences.values.tallCards)
    turnedBoard: boolean = $derived(this.preferences.values.turnedBoard)
    minimalFaces: boolean = $derived(this.preferences.values.minimalFaces)
    view: BoardView = $derived(boardView(this.flatBoard))
    layout: CardLayout = $derived(
        cardLayoutOf(this.tallCards ? PLAYING_CARD : SQUARE_CARD, this.turnedBoard)
    )

    toggleFlatBoard() {
        this.preferences.set({ flatBoard: !this.flatBoard })
    }

    toggleTallCards() {
        this.preferences.set({ tallCards: !this.tallCards })
    }

    toggleTurnedBoard() {
        this.preferences.set({ turnedBoard: !this.turnedBoard })
    }

    toggleMinimalFaces() {
        this.preferences.set({ minimalFaces: !this.minimalFaces })
    }

    myFaction: HydratedFaction | undefined = $derived.by(() => {
        const playerId = this.myPlayer?.id
        return this.gameState.factions.find((faction) => faction.playerId === playerId)
    })

    private canAct(type: ActionType): boolean {
        return (
            !this.isViewingHistory &&
            this.myPlayer !== undefined &&
            this.gameState.activePlayerIds.includes(this.myPlayer.id) &&
            this.validActionTypes.includes(type)
        )
    }

    canBid = $derived(this.canAct(ActionType.Bid))
    canPlaceStarter = $derived(this.canAct(ActionType.PlaceStarter))
    canDrawCard = $derived(this.canAct(ActionType.DrawCard))
    canDrawMore = $derived(this.canAct(ActionType.DrawMore))
    canDiscard = $derived(this.canAct(ActionType.Discard))
    canHatch = $derived(this.canAct(ActionType.Hatch))
    // The turn's options with pyramids on the board.
    canOption = $derived(this.canAct(ActionType.Grow))

    // ---- The selection ----

    private selectionOwner: string | undefined = $state(undefined)
    private selection: ChoiceSelection = $state({})
    private own: ChoiceSelection = $derived(
        this.selectionOwner === this.myPlayer?.id ? this.selection : {}
    )

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                ChoiceOrder,
                () => this.own,
                (selection) => this.select(selection)
            )
        )
    }

    override keepsLocalSelections(_transition: PresentedTransition): boolean {
        return false
    }

    override beforeNewState(transition: PresentedTransition) {
        super.beforeNewState(transition)
        this.selection = {}
    }

    private select(selection: ChoiceSelection) {
        this.selectionOwner = this.myPlayer?.id
        this.selection = selection
    }

    picks: number[] = $derived(
        getStagedSelectionValue<ChoiceValues, 'cards'>(this.own, 'cards') ?? []
    )
    selectedPiece: number | undefined = $derived(
        getStagedSelectionValue<ChoiceValues, 'piece'>(this.own, 'piece')
    )
    private flyFromKey: string | undefined = $derived(
        getStagedSelectionValue<ChoiceValues, 'from'>(this.own, 'from')
    )
    victim: number | undefined = $derived(
        getStagedSelectionValue<ChoiceValues, 'victim'>(this.own, 'victim')
    )

    // What the cards picked are for: a bid, a discard, a card to build, an ace to fly, or face
    // cards and aces to spend on an attack.
    pickedFor: 'bid' | 'discard' | 'build' | 'fly' | 'attack' | undefined = $derived.by(() => {
        if (this.canBid) return 'bid'
        if (this.canDiscard) return 'discard'
        const [first] = this.picks
        if (first === undefined || (!this.canOption && !this.canHatch)) return undefined
        if (isNumberCard(first)) return 'build'
        if (this.picks.length === 1 && isAce(first) && this.victim === undefined) return 'fly'
        return 'attack'
    })

    excess: number = $derived(this.myFaction ? this.gameState.excess(this.myFaction.id) : 0)

    pickable(cardId: number): boolean {
        const faction = this.myFaction
        if (!faction || !this.choosing) return false
        if (this.picks.includes(cardId)) return true
        if (this.canBid) return biddable(faction).includes(cardId) && this.picks.length === 0
        if (this.canDiscard) return this.picks.length < this.excess
        if (!this.canOption && !this.canHatch) return false
        const [first] = this.picks
        if (first === undefined) return isNumberCard(cardId) || attackPoints(cardId) > 0
        if (isNumberCard(first)) return false
        return attackPoints(cardId) > 0 && !isNumberCard(cardId)
    }

    tapHandCard(cardId: number) {
        if (!this.pickable(cardId)) return
        const picks = this.picks.includes(cardId)
            ? this.picks.filter((pick) => pick !== cardId)
            : this.canBid || (isNumberCard(cardId) && !this.canDiscard)
              ? [cardId]
              : [...this.picks, cardId]
        this.select(pushStagedSelectionValue({}, ChoiceOrder, 'cards', picks))
    }

    letGo() {
        this.select({})
    }

    // ---- Spaces and pieces marked ----

    // Where a card may be laid: a starting card or a hatch beside any card, a build beside one
    // the player occupies, a flown card beside another.
    openings: ReadonlySet<string> = $derived.by(() => {
        const faction = this.myFaction
        const board = this.gameState.board
        if (!faction) return new Set()
        if (this.canPlaceStarter) return new Set(board.wastelands().map(spaceKey))
        if (this.pickedFor === 'build') {
            const spaces =
                this.canHatch && !this.gameState.hasPyramids(faction.id)
                    ? board.wastelands()
                    : board.buildSpaces(faction.id)
            return new Set(spaces.map(spaceKey))
        }
        if (this.pickedFor === 'fly' && this.flyFromKey) {
            const from = parseKey(this.flyFromKey)
            const spaces = board.wastelands().filter((space) => {
                if (!board.hasTerritoryNextTo(space, from)) return false
                const after = board.territories.map((t) => (sameSpace(t, from) ? space : t))
                return isConnected(after, true)
            })
            return new Set(spaces.map(spaceKey))
        }
        return new Set()
    })

    // Cards to tap: the player's cards to fly from, or cards beside a selected pyramid to move to.
    cardTargets: ReadonlySet<string> = $derived.by(() => {
        const faction = this.myFaction
        const board = this.gameState.board
        if (!faction) return new Set()
        if (this.pickedFor === 'fly' && !this.flyFromKey) {
            return new Set(
                board.territories.filter((t) => board.occupies(faction.id, t)).map(spaceKey)
            )
        }
        const piece =
            this.selectedPiece === undefined ? undefined : board.pyramid(this.selectedPiece)
        if (piece) {
            return new Set(
                neighbours(piece)
                    .filter((space) => board.territoryAt(space))
                    .map(spaceKey)
            )
        }
        return new Set()
    })

    selectedSpace: string | undefined = $derived(this.flyFromKey)

    // The pyramids to tap: the player's own to grow, spawn beside or move; or another colour's
    // within reach to attack with the cards picked.
    pieceTargets: ReadonlySet<number> = $derived.by(() => {
        const faction = this.myFaction
        const board = this.gameState.board
        if (!faction || !this.canOption) return new Set()
        if (this.pickedFor === 'attack') {
            return new Set(
                board.pyramids
                    .filter((piece) => STOCK.factionOf(piece.id) !== faction.id)
                    .filter((piece) =>
                        [spaceOf(piece), ...neighbours(piece)].some(
                            (space) => board.territoryAt(space) && board.occupies(faction.id, space)
                        )
                    )
                    .filter((piece) => paysFor(this.picks, STOCK.sizeOf(piece.id)))
                    .map((piece) => piece.id)
            )
        }
        if (this.picks.length > 0) return new Set()
        return new Set(board.piecesOf(faction.id).map((piece) => piece.id))
    })

    tapPiece(pieceId: number) {
        if (!this.choosing) return
        if (this.pickedFor === 'attack' && this.pieceTargets.has(pieceId)) {
            this.select(setStagedSelectionValue(this.own, ChoiceOrder, 'victim', pieceId, 'manual'))
            return
        }
        if (this.picks.length === 0 && this.pieceTargets.has(pieceId)) {
            this.select(setStagedSelectionValue({}, ChoiceOrder, 'piece', pieceId, 'manual'))
            return
        }
        const piece = this.gameState.board.pyramid(pieceId)
        if (piece) this.tapSpace(spaceOf(piece))
    }

    tapSpace(space: Space) {
        const faction = this.myFaction
        if (!faction || !this.choosing) return
        const key = spaceKey(space)
        const [card] = this.picks
        if (this.openings.has(key)) {
            if (this.canPlaceStarter) {
                this.act(
                    this.createPlayerAction(PlaceStarter, {
                        factionId: faction.id,
                        ...spaceOf(space)
                    })
                )
            } else if (this.pickedFor === 'build' && card !== undefined) {
                const kind = this.gameState.hasPyramids(faction.id) ? Build : Hatch
                this.act(
                    this.createPlayerAction(kind, {
                        factionId: faction.id,
                        cardId: card,
                        ...spaceOf(space)
                    })
                )
            } else if (this.pickedFor === 'fly' && card !== undefined && this.flyFromKey) {
                this.act(
                    this.createPlayerAction(Fly, {
                        factionId: faction.id,
                        aceId: card,
                        from: parseKey(this.flyFromKey),
                        to: spaceOf(space)
                    })
                )
            }
            return
        }
        if (this.cardTargets.has(key)) {
            if (this.pickedFor === 'fly') {
                this.select(setStagedSelectionValue(this.own, ChoiceOrder, 'from', key, 'manual'))
            } else if (this.selectedPiece !== undefined) {
                this.act(
                    this.createPlayerAction(Move, {
                        factionId: faction.id,
                        pieceId: this.selectedPiece,
                        ...spaceOf(space)
                    })
                )
            }
        }
    }

    // ---- The panel's buttons ----

    canGrowSelected: boolean = $derived.by(() => {
        const faction = this.myFaction
        if (!faction || this.selectedPiece === undefined) return false
        const larger = resized(STOCK.sizeOf(this.selectedPiece), 1)
        return (
            larger !== undefined && this.gameState.board.freePiece(faction.id, larger) !== undefined
        )
    })

    canSpawnSelected: boolean = $derived.by(() => {
        const faction = this.myFaction
        const piece =
            this.selectedPiece === undefined
                ? undefined
                : this.gameState.board.pyramid(this.selectedPiece)
        return (
            faction !== undefined &&
            piece !== undefined &&
            this.gameState.board.territoryAt(piece) !== undefined &&
            this.gameState.board.freePiece(faction.id, PyramidSize.Small) !== undefined
        )
    })

    grow() {
        const faction = this.myFaction
        if (faction && this.selectedPiece !== undefined && this.canGrowSelected) {
            this.act(
                this.createPlayerAction(Grow, {
                    factionId: faction.id,
                    pieceId: this.selectedPiece
                })
            )
        }
    }

    spawn() {
        const faction = this.myFaction
        const piece =
            this.selectedPiece === undefined
                ? undefined
                : this.gameState.board.pyramid(this.selectedPiece)
        if (faction && piece && this.canSpawnSelected) {
            this.act(this.createPlayerAction(Spawn, { factionId: faction.id, ...spaceOf(piece) }))
        }
    }

    // The sizes the player may convert the attacked pyramid to.
    convertSizes: PyramidSize[] = $derived.by(() => {
        const faction = this.myFaction
        if (!faction || this.victim === undefined) return []
        const most = STOCK.sizeOf(this.victim)
        return PYRAMID_SIZES.filter(
            (size) => size <= most && this.gameState.board.freePiece(faction.id, size) !== undefined
        )
    })

    attack(convertTo?: PyramidSize) {
        const faction = this.myFaction
        const victim = this.victim
        if (!faction || victim === undefined) return
        this.act(
            this.createPlayerAction(Attack, {
                factionId: faction.id,
                pieceId: victim,
                cardIds: this.picks,
                ...(convertTo === undefined ? {} : { convertTo }),
                ...(drawsChange(this.picks, victim) ? { revealsInfo: true } : {})
            })
        )
    }

    bid() {
        const faction = this.myFaction
        const [cardId] = this.picks
        if (faction && cardId !== undefined && this.canBid) {
            this.act(this.createPlayerAction(Bid, { factionId: faction.id, cardId }))
        }
    }

    discard() {
        const faction = this.myFaction
        if (faction && this.picks.length === this.excess) {
            this.act(
                this.createPlayerAction(Discard, { factionId: faction.id, cardIds: this.picks })
            )
        }
    }

    drawCard() {
        const faction = this.myFaction
        if (faction && this.canDrawCard) {
            this.act(
                this.createPlayerAction(DrawCard, { factionId: faction.id, revealsInfo: true })
            )
        }
    }

    drawMore() {
        const faction = this.myFaction
        if (faction && this.canDrawMore) {
            this.act(
                this.createPlayerAction(DrawMore, { factionId: faction.id, revealsInfo: true })
            )
        }
    }

    // The power block that won, to mark on the board.
    winningBlock: ReadonlySet<string> = $derived(
        new Set((this.gameState.win?.block ?? []).map(spaceKey))
    )

    factionName(factionId: number): string {
        return this.getPlayerName(this.gameState.faction(factionId).playerId)
    }

    private act(action: Parameters<typeof this.applyAction>[0]) {
        this.sending = true
        void this.applyAction(action).finally(() => {
            this.sending = false
        })
    }

    private sending = $state(false)
    choosing: boolean = $derived(!this.sending && !this.updatingVisibleState)
}
