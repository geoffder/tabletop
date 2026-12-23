import { tick } from 'svelte'
import { SvelteMap } from 'svelte/reactivity'
import type { Color, GameAction, GameState, HydratedGameState } from '@tabletop/common'
import { GameSession, type PresentedTransition } from '@tabletop/frontend-components'
import type { TableViewValues } from '@tabletop/card-territory'
import { CardFlights } from '../animators/cardFlights.svelte.js'
import { HandMotion } from '../animators/handMotion.svelte.js'
import { cardLayout, type CardLayout } from '../board/geometry.js'
import { LayoutMemory } from '../board/placement.js'
import { boardView, type BoardView } from '../board/view.js'
import { coinLook } from '../board/coinLook.svelte.js'
import { minimalLook } from '../board/minimalLook.svelte.js'
import { arranged, loadHandOrder, saveHandOrder } from './handOrder.js'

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
}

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
    abstract readonly playableCards: ReadonlySet<number>
    abstract readonly picks: readonly number[]
    abstract readonly pickedCard: number | undefined
    abstract readonly recallLimit: number
    abstract readonly cardsInPlay: readonly number[]
    abstract readonly canTakeBackPlay: boolean
    abstract readonly canTakePool: boolean
    abstract readonly deckAction: DeckAction
    abstract readonly drawRoom: number
    abstract cardLetter(cardId: number, fromDiscard?: boolean): string | undefined
    abstract tapHandCard(cardId: number): void
    abstract tapDiscard(cardId: number): void
    abstract tapPoolCard(cardId: number): void
    abstract tapDeck(): void
    abstract putDownPlay(): Promise<void>
    abstract letGo(): void
}
