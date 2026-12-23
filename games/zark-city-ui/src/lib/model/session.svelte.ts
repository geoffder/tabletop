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
import type { Color, GameAction } from '@tabletop/common'
import {
    type Facing,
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
    isBid,
    isNumberCard,
    isRevealBids,
    Move,
    paysFor,
    PlaceStarter,
    Spawn,
    STOCK,
    type ZarkCityPreferences,
    ZarkCityPreferenceDefinition,
    type ZarkCityProjectedState
} from '@tabletop/zark-city'
import { powerShowOf } from '$lib/board/powerShow.js'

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

export class ZarkCityGameSession extends CardTableSession<
    ZarkCityProjectedState,
    HydratedZarkCityGameState
> {
    readonly preferences: TitlePreferences<typeof ZarkCityPreferences> = this.createPreferences(
        ZarkCityPreferenceDefinition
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

    // The viewer's colour while it may act: its bid, its starting card, or its turn.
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

    // The power block that won, marked on the board.
    private winningBlock: ReadonlySet<string> = $derived(
        new Set((this.gameState.win?.block ?? []).map(spaceKey))
    )

    override get wonSpaces(): ReadonlySet<string> {
        return this.winningBlock
    }

    factionName(factionId: number): string {
        return this.getPlayerName(this.gameState.faction(factionId).playerId)
    }

    // ---- What the shared hand and piles read ----

    // No card stays in play over the hand: a card built goes straight to the board, and cards
    // spent go straight to the discards.
    inPlayOf(_state: HydratedZarkCityGameState, _actions: readonly GameAction[]): InPlay {
        return { cards: [] }
    }

    readonly cardsInPlay: number[] = []

    boardCardIds(state: HydratedZarkCityGameState): number[] {
        return state.board.territories.map((territory) => territory.cardId)
    }

    tradeIn(_action: GameAction): undefined {
        return undefined
    }

    poolOf(_state: HydratedZarkCityGameState): CardPool | undefined {
        return undefined
    }

    // Hand cards the player may tap now.
    tappableHand: ReadonlySet<number> = $derived.by(() => {
        const hand = this.myFaction?.hand ?? []
        return new Set(hand.filter((cardId) => this.pickable(cardId)))
    })
    // Raised above the rest: the cards that may be chosen for a bid or a discard.
    offeredHand: ReadonlySet<number> = $derived(
        this.canBid || this.canDiscard ? this.tappableHand : new Set<number>()
    )
    readonly offeredDiscards: ReadonlySet<number> = new Set()
    readonly pickedCard = undefined
    readonly recallLimit = 0
    readonly canTakePool = false
    // No card stays in play to be taken back or swapped: a card built goes straight to the
    // board, and cards spent straight to the discards.
    protected playedCardOf(_action: GameAction): undefined {
        return undefined
    }

    protected playUnused(_cardId: number): boolean {
        return false
    }

    protected playActionFor(_cardId: number): undefined {
        return undefined
    }

    protected clearPlay() {
        this.select({})
    }

    protected takesCard(_action: GameAction): boolean {
        return false
    }

    protected readonly usingCardPowers = false

    // The draw pile gives the card every turn starts with.
    deckAction: DeckAction = $derived(this.canDrawCard && this.choosing ? 'draw' : undefined)
    readonly drawRoom = 1

    tapDeck() {
        if (this.deckAction === 'draw') this.drawCard()
    }

    cardLetter(_cardId: number, _fromDiscard?: boolean): string | undefined {
        return undefined
    }

    tapDiscard(_cardId: number) {}

    tapPoolCard(_cardId: number) {}

    // ---- What the shared board reads ----

    boardOf(state: ZarkCityProjectedState): TableBoard {
        return state.board
    }

    pieceFactionOf(pieceId: number): number {
        return STOCK.factionOf(pieceId)
    }

    pieceSizeOf(pieceId: number): PyramidSize {
        return STOCK.sizeOf(pieceId)
    }

    // A turn is the actions its colour takes; the bids and the bids shown take none.
    override actionFactionOf(action: GameAction): number | undefined {
        if (isBid(action) || isRevealBids(action)) return undefined
        return super.actionFactionOf(action)
    }

    powerShowOf(
        action: GameAction,
        scene: PowerScene<HydratedZarkCityGameState>
    ): PowerShow | undefined {
        return powerShowOf(action, scene)
    }

    // The spaces to tap: where a card may be laid, and the cards to fly from or move to.
    spaceTargets: ReadonlySet<string> = $derived(new Set([...this.openings, ...this.cardTargets]))

    // Every space a card may be laid, so those past the board's edge are drawn too.
    markedSpaces: Space[] = $derived([...this.openings].map(parseKey))

    readonly markedMinion = undefined
    readonly cardSpaces: ReadonlyMap<string, string> = new Map()
    // Zark City's pyramids always stand upright.
    readonly facingFor: FacingChoice | undefined = undefined
    readonly facingOptional = false
    readonly facingChoices: readonly Facing[] = []

    chooseFacing(_facing: Facing | undefined) {}
}
