import { tick } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import type { Color, GameAction, GameState, HydratedGameState } from '@tabletop/common'
import { GameSession, type PresentedTransition } from '@tabletop/frontend-components'
import type { Facing, PyramidSize, Space, TableViewValues } from '@tabletop/card-territory'
import { CardFlights } from '../animators/cardFlights.svelte.js'
import { HandMotion } from '../animators/handMotion.svelte.js'
import { cardLayout, type CardLayout } from '../board/geometry.js'
import { LayoutMemory } from '../board/placement.js'
import { boardView, type BoardView } from '../board/view.js'
import { coinLook } from '../board/coinLook.svelte.js'
import { minimalLook } from '../board/minimalLook.svelte.js'
import { arranged, loadHandOrder, saveHandOrder } from './handOrder.js'
import { placeBoard } from '../board/boardPlacement.js'
import {
    actionFaction,
    lastTurnMarks,
    NO_MARKS,
    recentTurns,
    type LastTurnMarks
} from '../board/lastTurns.js'
import { asPyramidColor, type PlacedPiece, type Remembered } from '../board/placement.js'
import type { PyramidColor } from '../board/pyramid.js'
import { spacesOnBoard, type TableBoard, type TablePyramid } from '../board/tableBoard.js'
import type { PowerScene, PowerShow } from '../animators/powerScene.js'

// A colour at the table, as the shared table reads it.
export interface TableFaction {
    readonly id: number
    readonly playerId: string
    readonly color: Color
    readonly hand?: number[]
    readonly handCount: number
}

// What the shared table reads of a title's state: its colours, their hands, the piles and whose
// turn it is. Every card-territory title's state has these.
export interface TableState extends HydratedGameState {
    readonly factions: readonly TableFaction[]
    faction(factionId: number): TableFaction
    readonly discard: readonly number[]
    readonly deck: { readonly remaining: number }
    readonly turn?: { readonly factionId: number }
    readonly actionCount: number
}

// Where a pyramid moved twice in one go stops between: the board as it stands there.
export type TwoLegStop = { pieceId: number; board: TableBoard }

// A pyramid whose facing is being picked, on the space it stands on or is going to.
export type FacingChoice = { pieceId?: number; space: Space; required: boolean }

// Cards in play, shown over the hand: the card played from the hand, if one was, and every card
// in play stacked in the order it came.
export type InPlay = { cards: number[]; played?: number }

// A pool of cards beside the hand to take from, such as bid cards waiting to be taken back.
export type CardPool = { label: string; cards: number[] }

// What the draw pile does when tapped now, if anything.
export type DeckAction = 'draw' | 'turnOver' | 'lay' | undefined

// The view menu's settings, as the shared table reads and writes them.
export interface TableViewPreferenceStore {
    readonly values: TableViewValues
    set(values: Partial<TableViewValues>): unknown
}

export type CardFaces = 'tarot' | 'light' | 'dark'

const NO_SPACES: ReadonlySet<string> = new Set()

// A card-territory title's game session: the view the player picks, the hand's order, the cards
// flying and the hand moving as a change plays, which every title's table shares; and what the
// shared hand, piles and board ask of the title, which it fills in.
export abstract class CardTableSession<
    T extends GameState,
    U extends HydratedGameState<T> & T & TableState
> extends GameSession<T, U> {
    // The title's preferences, which hold the view menu's settings among its own.
    protected abstract viewPreferences(): TableViewPreferenceStore

    // Cards flying between the hand, the piles and the board as a change plays.
    readonly cardFlights = new CardFlights()

    // The cards by the hand moving as a change plays (animators/handMotion).
    readonly handMotion: HandMotion<U> = new HandMotion<U>(this)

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

    flatBoard: boolean = $derived(this.viewPreferences().values.flatBoard)
    squareCards: boolean = $derived(this.viewPreferences().values.squareCards)
    turnedBoard: boolean = $derived(this.viewPreferences().values.turnedBoard)
    plainFaces: boolean = $derived(this.viewPreferences().values.plainFaces)
    darkFaces: boolean = $derived(this.viewPreferences().values.darkFaces)
    // The cards' faces: the art, or the minimal faces, light or dark.
    faces: CardFaces = $derived(this.plainFaces ? (this.darkFaces ? 'dark' : 'light') : 'tarot')
    pipNames: boolean = $derived(this.viewPreferences().values.pipNames)
    colourWash: boolean = $derived(this.viewPreferences().values.colourWash)
    flatCoins: boolean = $derived(this.viewPreferences().values.flatCoins)
    cornerIndices: boolean = $derived(this.viewPreferences().values.cornerIndices)
    coinSize: number = $derived(this.viewPreferences().values.coinSize)
    recentTurnMarks: boolean = $derived(this.viewPreferences().values.recentTurns)

    view: BoardView = $derived(boardView(this.flatBoard))
    layout: CardLayout = $derived({
        ...cardLayout(this.squareCards, this.turnedBoard),
        dodge: minimalLook.dodge,
        plain: this.plainFaces
    })

    // The coins and the minimal faces follow the player's settings once the table is drawn.
    followViewSettings() {
        minimalLook.preferences = this
        coinLook.preferences = this
    }

    toggleFlatBoard() {
        this.viewPreferences().set({ flatBoard: !this.flatBoard })
    }

    toggleSquareCards() {
        this.viewPreferences().set({ squareCards: !this.squareCards })
    }

    toggleTurnedBoard() {
        this.viewPreferences().set({ turnedBoard: !this.turnedBoard })
    }

    // The minimal faces in place of the art, light or dark as last shown (light if never), or
    // the art again.
    toggleMinimalFaces() {
        this.viewPreferences().set({ plainFaces: !this.plainFaces })
    }

    // The minimal faces light or dark, or the art again when those already shown are picked.
    pickMinimalFaces(faces: 'light' | 'dark') {
        if (this.faces === faces) this.viewPreferences().set({ plainFaces: false })
        else this.viewPreferences().set({ plainFaces: true, darkFaces: faces === 'dark' })
    }

    toggleColourWash() {
        this.viewPreferences().set({ colourWash: !this.colourWash })
    }

    togglePipNames() {
        this.viewPreferences().set({ pipNames: !this.pipNames })
    }

    toggleCornerIndices() {
        this.viewPreferences().set({ cornerIndices: !this.cornerIndices })
    }

    toggleFlatCoins() {
        this.viewPreferences().set({ flatCoins: !this.flatCoins })
    }

    setCoinSize(size: number) {
        this.viewPreferences().set({ coinSize: size })
    }

    toggleRecentTurnMarks() {
        this.viewPreferences().set({ recentTurns: !this.recentTurnMarks })
    }

    // While a new state is put on screen: whatever it moves has moved already, on the change's
    // timeline, or should not move at all, as on a silent swap; nothing by the hand eases to it
    // by a transition of its own.
    publishing = $state(false)

    override beforeNewState(transition: PresentedTransition) {
        super.beforeNewState(transition)
        this.publishing = true
        void tick().then(() => (this.publishing = false))
    }

    // ---- What the title tells the shared hand and piles ----

    // The viewer's own colours.
    abstract readonly myFactions: readonly TableFaction[]
    // The colour the viewer acts for now, if any.
    abstract readonly actingFaction: TableFaction | undefined
    // The hand along the bottom of the table, and whether it is one only looked at.
    abstract readonly handOfTurn: TableFaction | undefined
    abstract readonly shownHandFaction: TableFaction | undefined
    abstract readonly lookingAtOtherHand: boolean
    abstract showHand(factionId: number): void
    abstract factionLabel(factionId: number): string
    abstract swatchOf(color: Color): string

    // Cards in play over the hand, as a state with the actions behind it shows them.
    abstract inPlayOf(state: U, actions: readonly GameAction[]): InPlay
    // The discard pile as it shows, without the cards in play.
    shownDiscardOf(state: U, inPlay: InPlay): number[] {
        return state.discard.filter((cardId) => !inPlay.cards.includes(cardId))
    }
    // The cards face up on the board, for a card flying to or from it.
    abstract boardCardIds(state: U): readonly number[]
    // The colours trading hands in an action, if it is a trade.
    abstract tradeIn(action: GameAction): { factionId: number; withId: number } | undefined
    // A pool of cards beside the hand, such as bid cards to take back.
    abstract poolOf(state: U): CardPool | undefined

    // What the viewer may tap by the hand now.
    abstract readonly offeredHand: ReadonlySet<number> | ReadonlyMap<number, unknown>
    abstract readonly offeredDiscards: ReadonlySet<number> | ReadonlyMap<number, unknown>
    // The hand's cards the title lets the viewer tap now; while the card just played is still
    // unused, every card may be tapped besides, to play in its place (playableCards).
    abstract readonly tappableHand: ReadonlySet<number>
    abstract readonly picks: readonly number[]
    abstract readonly pickedCard: number | undefined
    abstract readonly recallLimit: number
    abstract readonly cardsInPlay: readonly number[]
    abstract readonly canTakePool: boolean
    abstract readonly deckAction: DeckAction
    abstract readonly drawRoom: number
    abstract cardLetter(cardId: number, fromDiscard?: boolean): string | undefined
    abstract tapHandCard(cardId: number): void
    abstract tapDiscard(cardId: number): void
    abstract tapPoolCard(cardId: number): void
    abstract tapDeck(): void
    abstract letGo(): void

    // ---- Playing from the hand, the same in every title ----

    // A choice of the viewer's on its way to the server.
    protected sending = $state(false)
    // Whether the player is choosing: nothing of theirs on its way, and nothing playing out.
    choosing: boolean = $derived(!this.sending && !this.updatingVisibleState)

    // Sends a choice, the player waiting until it is on its way.
    protected act(action: Parameters<typeof this.applyAction>[0]) {
        this.sending = true
        void this.applyAction(action).finally(() => {
            this.sending = false
        })
    }

    // The card an action played from the hand, if it played one.
    protected abstract playedCardOf(action: GameAction): number | undefined
    // Whether a card in play has had none of its powers used yet.
    protected abstract playUnused(cardId: number): boolean
    // The action playing a card from the hand now, if the card may be played now.
    protected abstract playActionFor(
        cardId: number
    ): Parameters<typeof this.applyAction>[0] | undefined
    // Lets go of everything chosen for the card in play.
    protected abstract clearPlay(): void
    // Whether an action took up a card whose powers are used next (played it or activated it),
    // and whether such a card's powers are being used now.
    protected abstract takesCard(action: GameAction): boolean
    protected abstract readonly usingCardPowers: boolean

    // Whether the card just played may be put back, before any of its powers is used.
    canTakeBackPlay: boolean = $derived.by(() => {
        const played = this.undoableAction
        const cardId = played === undefined ? undefined : this.playedCardOf(played)
        return cardId !== undefined && this.cardsInPlay.includes(cardId) && this.playUnused(cardId)
    })

    // Hand cards the viewer may tap now: the title's, or, while the card just played is still
    // unused, every one, to play in its place.
    playableCards: ReadonlySet<number> = $derived.by(() =>
        this.canTakeBackPlay ? new Set(this.actingFaction?.hand ?? []) : this.tappableHand
    )

    // Whether a card in play is being swapped for another from the hand.
    swapping = $state(false)

    // Another card tapped while one just played is still out, before any of its powers is used:
    // the one out goes back to the hand and the card tapped is played instead. Throughout
    // (`swapping`), until the new card shows in play, the board hides its marks and the action
    // panel holds what it showed, so the state between, with no card in play, does not flash up.
    // A tick lets the panel copy itself before the card is taken back, and the card is played
    // once the hand it went back to shows: the take-back plays its motion before its state is
    // published.
    protected async swapPlay(cardId: number) {
        this.clearPlay()
        this.swapping = true
        try {
            await tick()
            await this.undoCommittedAction()
            await this.waitForVisibleTransitionSettled()
            const action = this.playActionFor(cardId)
            if (!action) return
            this.sending = true
            await this.applyAction(action)
            await this.waitForVisibleTransitionSettled()
        } finally {
            this.sending = false
            this.swapping = false
        }
    }

    // Puts the card just played back in the hand, as a drag of another card of the hand begins
    // while it is out, before any of its powers is used, as a tap on that card would; settled
    // once the hand it went back to shows, so a card dropped up out of the hand plays from it.
    async putDownPlay() {
        if (this.updatingVisibleState || !this.canTakeBackPlay) return
        this.clearPlay()
        await this.undoCommittedAction()
        await this.waitForVisibleTransitionSettled()
    }

    // The action that took up the card whose powers are being used, if Undo can reach it.
    protected cardTaken: GameAction | undefined = $derived.by(() => {
        if (!this.usingCardPowers) return undefined
        return this.undoableTargets.find((action) => this.takesCard(action))
    })

    // With nothing chosen, a tap away from every choice puts down the card whose powers are
    // being used, undoing back to before it was played or activated, so long as Undo can still
    // reach that far. Whether it did.
    protected putDownTakenCard(): boolean {
        if (this.cardTaken === undefined) return false
        this.clearPlay()
        void this.undoCommittedAction(this.cardTaken)
        return true
    }

    // ---- What the title tells the shared board ----

    // The board of a state, hydrated or as recorded.
    abstract boardOf(state: T): TableBoard
    abstract pieceFactionOf(pieceId: number): number
    abstract pieceSizeOf(pieceId: number): PyramidSize
    // Whether an action ends its colour's turn, for the marks of the turns since the viewer's;
    // without it, a turn ends where the next colour acts.
    endsTurn?(action: GameAction): boolean
    // The colour an action is taken for, if any.
    actionFactionOf(action: GameAction): number | undefined {
        return actionFaction(action)
    }
    // The flavour an action's power plays over the board, if it uses one.
    abstract powerShowOf(action: GameAction, scene: PowerScene<U>): PowerShow | undefined
    // Where a pyramid an action moves twice stops between its two moves, if it does.
    twoLegStopOf(_action: GameAction, _from: U): TwoLegStop | undefined {
        return undefined
    }

    pieceColorOf(state: U, pieceId: number): PyramidColor {
        return asPyramidColor(state.faction(this.pieceFactionOf(pieceId)).color)
    }

    // Every pyramid of a state where the board draws it, far ones first.
    placedPieces(state: U, remembered?: Remembered): PlacedPiece<TablePyramid>[] {
        return this.placedOn(this.boardOf(state), state, remembered)
    }

    // The pyramids of any board, such as one from before a turn, in a state's colours.
    placedOn(board: TableBoard, state: U, remembered?: Remembered): PlacedPiece<TablePyramid>[] {
        return placeBoard(
            board,
            {
                colorOf: (pieceId) => this.pieceColorOf(state, pieceId),
                sizeOf: (pieceId) => this.pieceSizeOf(pieceId)
            },
            this.layout,
            this.view,
            remembered
        )
    }

    // Every space a pyramid or territory could be sent to.
    spacesInPlayOf(state: U): Space[] {
        return spacesOnBoard(this.boardOf(state))
    }

    // What the turns since the viewer's own did on the board, to mark in each colour; nothing
    // while the marks are switched off.
    lastTurns: LastTurnMarks = $derived.by(() => {
        if (!this.recentTurnMarks) return NO_MARKS
        const turns = recentTurns(
            this.gameState.dehydrate(),
            this.actions,
            new Set(this.myFactions.map((faction) => faction.id)),
            this.gameState.factions.length,
            {
                boardOf: (state) => this.boardOf(state),
                toPlay: this.gameState.turn?.factionId,
                factionOf: (action) => this.actionFactionOf(action),
                ...(this.endsTurn
                    ? { endsTurn: (action: GameAction) => this.endsTurn?.(action) === true }
                    : {})
            }
        )
        return lastTurnMarks(turns, this.boardOf(this.gameState), {
            factionOf: (pieceId) => this.pieceFactionOf(pieceId),
            sizeOf: (pieceId) => this.pieceSizeOf(pieceId)
        })
    })

    // What the viewer may choose on the board now.
    abstract readonly facingFor: FacingChoice | undefined
    abstract readonly facingOptional: boolean
    abstract readonly facingChoices: readonly Facing[]
    abstract chooseFacing(facing: Facing | undefined): void
    abstract tapSpace(space: Space): void
    abstract tapPiece(pieceId: number): void
    abstract readonly spaceTargets: ReadonlySet<string>
    abstract readonly markedSpaces: readonly Space[]
    abstract readonly selectedSpace: string | undefined
    abstract readonly selectedPiece: number | undefined
    abstract readonly pieceTargets: ReadonlySet<number>
    abstract readonly markedMinion: number | undefined
    // The letters on the board's cards a choice is picked by, by space.
    abstract readonly cardSpaces: ReadonlyMap<string, string>
    // The spaces that won the game, marked on the board, such as a power block. A getter, not a
    // field, so a title's own (a $derived, an accessor) is not hidden by one on the instance.
    get wonSpaces(): ReadonlySet<string> {
        return NO_SPACES
    }
}
