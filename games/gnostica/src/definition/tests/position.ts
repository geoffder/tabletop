import type { GameAction, GameConfig } from '@tabletop/common'
import { ActionType } from '../actions.js'
import { starWheelFromConfig } from '../config.js'
import { MachineState } from '../states.js'
import type { Pyramid, Territory } from '../../model/board.js'
import type { GnosticaProjectedState } from '../../model/gameState.js'
import { newTurn } from '../../model/turn.js'
import { recordStartingPosition } from '../../stateHandlers/flow.js'
import { type PowerUse, revealsCards } from '../../model/uses.js'
import { minorCard, Suit } from '../../model/cards.js'
import { Facing } from '../../model/pyramids.js'
import {
    actionBase,
    createGame,
    engine,
    type GnosticaGame,
    hydrate,
    playerIdsFor,
    startGame,
    userAction
} from './playthrough.js'

export const SPOT = (suit: Suit, rank = 2) => minorCard(suit, rank)

// A 3×3 board of spot cards with `centre` in the middle.
export function grid(centre: number = SPOT(Suit.Cups, 9)) {
    const fillers = [3, 4, 5, 6, 7, 8, 10, 3].map((rank, index) =>
        minorCard([Suit.Discs, Suit.Swords][index % 2] ?? Suit.Discs, rank)
    )
    const cards = [...fillers.slice(0, 4), centre, ...fillers.slice(4)]
    return cards.map((cardId, index) => ({
        x: (index % 3) - 1,
        y: Math.floor(index / 3) - 1,
        cardId
    }))
}

export type PositionSetup = {
    players?: number
    config?: GameConfig
    territories?: Territory[]
    pyramids?: Pyramid[]
    hands?: number[][]
    discard?: number[]
    deck?: number[]
    turn?: number
}

// A started game rewritten to a position: colour `turn` (0 by default) about to choose its option.
export function position(setup: PositionSetup = {}): {
    game: GnosticaGame
    state: GnosticaProjectedState
} {
    const { game, state } = startGame(
        createGame(setup.config ?? {}, playerIdsFor(setup.players ?? 2))
    )
    const used = new Set<number>([
        ...(setup.territories ?? []).map((territory) => territory.cardId),
        ...(setup.hands ?? []).flat(),
        ...(setup.discard ?? [])
    ])
    state.board = {
        territories: setup.territories ?? state.board.territories,
        pyramids: setup.pyramids ?? []
    }
    for (const card of state.board.territories) used.add(card.cardId)
    state.factions.forEach((faction, index) => {
        const hand = setup.hands?.[index] ?? []
        faction.hand = [...hand]
        faction.handCount = hand.length
        faction.bid = undefined
        faction.hasBid = undefined
    })
    state.discard = [...(setup.discard ?? [])]
    const deck =
        setup.deck ??
        Array.from({ length: 78 }, (_, id) => id).filter((cardId) => !used.has(cardId))
    state.deck = { items: [...deck], remaining: deck.length }
    state.bidPool = []
    const factionId = setup.turn ?? 0
    const playerId = state.factions[factionId]?.playerId ?? ''
    state.turn = newTurn(factionId)
    state.turnManager.series = [{ type: 'turn', playerId, start: 0 }]
    state.machineState = starWheelFromConfig(game.config)
        ? MachineState.MovingZodiac
        : MachineState.ChoosingOption
    state.activePlayerIds = [playerId]
    state.positions = []
    const hydrated = hydrate(state)
    recordStartingPosition(hydrated, factionId, game.config)
    state.positions = hydrated.positions
    return { game, state }
}

export function pyramid(id: number, x: number, y: number, facing: Facing = Facing.Up): Pyramid {
    return { id, x, y, facing }
}

export class Table {
    // Every action processed so far, system actions included, with their metadata.
    actions: GameAction[] = []

    constructor(
        public game: GnosticaGame,
        public state: GnosticaProjectedState
    ) {}

    static at(setup: PositionSetup = {}) {
        const { game, state } = position(setup)
        return new Table(game, state)
    }

    get hydrated() {
        return hydrate(this.state)
    }

    private player(): string {
        const turn = this.state.turn
        if (!turn) throw Error('No turn')
        const faction = this.state.factions.find((candidate) => candidate.id === turn.factionId)
        return faction?.playerId ?? ''
    }

    private factionId(): number {
        const turn = this.state.turn
        if (!turn) throw Error('No turn')
        return turn.factionId
    }

    act(fields: { type: ActionType; [key: string]: unknown }): this {
        const action = userAction({
            ...actionBase(this.game, this.player()),
            factionId: this.factionId(),
            ...fields
        })
        const result = engine.executeCanonicalAction({ game: this.game, state: this.state, action })
        this.state = result.updatedState
        this.actions.push(...result.processedActions)
        return this
    }

    activate(x: number, y: number) {
        return this.act({ type: ActionType.ActivateCard, x, y })
    }

    play(cardId: number) {
        return this.act({ type: ActionType.PlayCard, cardId })
    }

    use(use: PowerUse) {
        return this.act({
            type: ActionType.UsePower,
            use,
            ...(revealsCards(use) ? { revealsInfo: true } : {})
        })
    }

    skip() {
        return this.act({ type: ActionType.SkipPower })
    }

    turnOver() {
        return this.act({ type: ActionType.TurnOverCard, revealsInfo: true })
    }

    endTurn(challenge = false) {
        return this.act({ type: ActionType.EndTurn, challenge })
    }

    draw(discards: number[], drawCount: number) {
        return this.act({
            type: ActionType.DrawCards,
            discards,
            drawCount,
            revealsInfo: drawCount > 0
        })
    }

    orient(pieceId: number, facing: Facing) {
        return this.act({ type: ActionType.Orient, pieceId, facing })
    }

    piece(id: number): Pyramid | undefined {
        return this.state.board.pyramids.find((candidate) => candidate.id === id)
    }

    territory(x: number, y: number): Territory | undefined {
        return this.state.board.territories.find(
            (candidate) => candidate.x === x && candidate.y === y
        )
    }
}
