import {
    assertExists,
    DrawBag,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PlayerState,
    type PrngState,
    Visibility
} from '@tabletop/common'
import { drawWithReshuffle, HydratedDeck, type Space } from '@tabletop/card-territory'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'
import { Board, FactionId, HydratedZarkCityBoard } from './board.js'
import { CardId, HAND_LIMIT } from './cards.js'
import { Faction, HydratedFaction } from './faction.js'

export type Turn = Type.Static<typeof Turn>
export const Turn = Type.Object({
    factionId: FactionId,
    // The card every turn starts with has been drawn.
    drawn: Type.Boolean()
})

export type Win = Type.Static<typeof Win>
export const Win = Type.Object({
    factionId: FactionId,
    block: Type.Array(Type.Object({ x: Type.Integer(), y: Type.Integer() }), {
        minItems: 3,
        maxItems: 3
    })
})

export type ZarkCityGameState = Type.Static<typeof ZarkCityGameState>
export const ZarkCityGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(PlayerState, { minItems: 2, maxItems: 5 }),
    machineState: Type.Enum(MachineState),
    factions: Type.Array(Faction, { minItems: 2, maxItems: 5 }),
    board: Board,
    deck: DrawBag(CardId),
    discard: Type.Array(CardId),
    // The colours still to lay their starting card, in turn order.
    toPlace: Type.Array(FactionId),
    turn: Type.Optional(Turn),
    // The power block that won.
    win: Type.Optional(Win)
})

export const ZarkCityGameStateValidator = Compile(ZarkCityGameState)
export const ZarkCityProjectedState = Visibility.createProjectionSchema(ZarkCityGameState)
export type ZarkCityProjectedState = Type.Static<typeof ZarkCityProjectedState>
const ZarkCityProjectedStateValidator = Compile(ZarkCityProjectedState)

export class HydratedZarkCityGameState
    extends HydratableGameState<typeof ZarkCityProjectedState, PlayerState>
    implements ZarkCityProjectedState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: PlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare factions: HydratedFaction[]
    declare board: HydratedZarkCityBoard
    declare deck: HydratedDeck
    declare discard: number[]
    declare toPlace: number[]
    declare turn?: Turn
    declare win?: Win

    constructor(data: ZarkCityProjectedState) {
        super(data, ZarkCityProjectedStateValidator)
        this.factions = data.factions.map((faction) => new HydratedFaction(faction))
        this.board = new HydratedZarkCityBoard(data.board)
        this.deck = new HydratedDeck(data.deck)
    }

    faction(factionId: number): HydratedFaction {
        const faction = this.factions.find((candidate) => candidate.id === factionId)
        assertExists(faction, `Colour ${factionId} is at the table`)
        return faction
    }

    factionOf(playerId: string): HydratedFaction {
        const faction = this.factions.find((candidate) => candidate.playerId === playerId)
        assertExists(faction, `Player ${playerId} has a colour`)
        return faction
    }

    // Colour ids in turn order.
    get seats(): number[] {
        return this.turnManager.turnOrder.map((playerId) => this.factionOf(playerId).id)
    }

    // The bids re-sort the colours, which no turn manager operation does, so this sets the order.
    reseat(seats: readonly number[]) {
        this.turnManager.turnOrder = seats.map((factionId) => this.faction(factionId).playerId)
    }

    nextFaction(after: number): number {
        const seats = this.seats
        const next = seats[(seats.indexOf(after) + 1) % seats.length]
        assertExists(next, 'A seat')
        return next
    }

    get turnFactionId(): number | undefined {
        return this.turn?.factionId
    }

    currentTurn(): Turn {
        assertExists(this.turn, 'A turn is under way')
        return this.turn
    }

    turnFaction(): HydratedFaction {
        return this.faction(this.currentTurn().factionId)
    }

    hasPyramids(factionId: number): boolean {
        return this.board.piecesOf(factionId).length > 0
    }

    drawCards(count: number): number[] {
        return drawWithReshuffle(this.deck, this.discard, count, this.getProtectedPrng().random)
            .drawn
    }

    drawableCount(): number {
        return this.deck.count() + this.discard.length
    }

    excess(factionId: number): number {
        return Math.max(0, this.faction(factionId).handCount - HAND_LIMIT)
    }

    layStarter(factionId: number, space: Space): number {
        const faction = this.faction(factionId)
        const cardId = faction.starter
        assertExists(cardId, `Colour ${factionId} has a starting card`)
        faction.starter = undefined
        return this.settle(factionId, cardId, space)
    }

    // Lays a card from a colour's hand on the board with a small pyramid of its colour on it.
    settle(factionId: number, cardId: number, space: Space): number {
        this.faction(factionId).takeFromHand([cardId])
        this.board.addTerritory({ x: space.x, y: space.y, cardId })
        const pieceId = this.board.freePiece(factionId, 1)
        assertExists(pieceId, 'A small pyramid is in the stash')
        this.board.addPyramid({ id: pieceId, x: space.x, y: space.y })
        return pieceId
    }

    // The first power block found, the mover's before the rest in turn order.
    findWin(moverId: number): Win | undefined {
        const seats = this.seats
        const start = seats.indexOf(moverId)
        const order = [...seats.slice(start), ...seats.slice(0, start)]
        for (const factionId of order) {
            const [block] = this.board.powerBlocks(factionId)
            if (block) return { factionId, block }
        }
        return undefined
    }

    finish(win: Win) {
        this.win = win
        this.result = GameResult.Win
        this.winningPlayerIds = [this.faction(win.factionId).playerId]
        this.turn = undefined
        this.activePlayerIds = []
    }
}
