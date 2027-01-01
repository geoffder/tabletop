import { assertExists, GameResult, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { type Pyramid, SpaceKind } from '../model/board.js'
import { cardPowers } from '../model/powers.js'
import { Major, minorCard, Suit, KING, QUEEN } from '../model/cards.js'
import { Facing, PyramidSize } from '../model/pyramids.js'
import { UseKind } from '../model/uses.js'
import { isLegalUse } from '../model/uses.js'
import { legalUses } from '../model/candidates.js'
import { EndReason } from '../model/gameState.js'
import { MachineState } from './states.js'
import { ActionType } from './actions.js'
import type { PowerUse } from '../model/uses.js'
import { Repetition, Sides } from './config.js'
import { grid, pyramid, SPOT, Table } from './tests/position.js'
import {
    actionBase,
    createGame,
    engine,
    hydrate,
    playerIdsFor,
    startGame
} from './tests/playthrough.js'
import { isEndTurn } from '../actions/endTurn.js'
import { isRevealBids } from '../actions/revealBids.js'

// What the last End turn, or the last reveal of the bids, recorded.
function endTurnMetadata(actions: readonly GameAction[]) {
    const last = actions.findLast((action) => isEndTurn(action))
    return isEndTurn(last) ? last.metadata : undefined
}
function revealed(actions: readonly GameAction[]) {
    const last = actions.findLast((action) => isRevealBids(action))
    return isRevealBids(last) ? last.metadata : undefined
}

// Pieces: colour 0 small 0–4, medium 5–9, large 10–14; colour 1 small 15–19, medium 20–24,
// large 25–29.
const CUPS = (rank = 2) => minorCard(Suit.Cups, rank)
const RODS = (rank = 2) => minorCard(Suit.Rods, rank)
const COINS = (rank = 2) => minorCard(Suit.Coins, rank)
const SWORDS = (rank = 2) => minorCard(Suit.Swords, rank)

describe('the table', () => {
    it('counts only orthogonal neighbours of a territory as wasteland', () => {
        const table = Table.at({ territories: grid() })
        const board = table.hydrated.board
        expect(board.kindOf({ x: 2, y: 0 })).toBe(SpaceKind.Wasteland)
        expect(board.kindOf({ x: 2, y: 2 })).toBe(SpaceKind.Void)
        expect(board.kindOf({ x: 0, y: 0 })).toBe(SpaceKind.Territory)
    })

    it('gives royalty one power and the Devil three', () => {
        expect(cardPowers(minorCard(Suit.Cups, KING))).toHaveLength(1)
        expect(cardPowers(Major.Devil)).toHaveLength(3)
    })
})

describe('turn options', () => {
    it('lets a colour without pyramids only place a small one on an empty space', () => {
        const table = Table.at({ territories: grid(), hands: [[CUPS()]] })
        expect(() => table.play(CUPS())).toThrow()
        table.act({ type: ActionType.PlacePyramid, x: 2, y: 0, facing: Facing.West })
        expect(table.piece(0)).toEqual(pyramid(0, 2, 0, Facing.West))
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('leaves a colour with no empty space to place in only the end of its turn', () => {
        const taken = [pyramid(15, 0, 0), pyramid(16, 1, 0), pyramid(17, -1, 0), pyramid(18, 0, 1)]
        const nextTurn = (pyramids: Pyramid[]) =>
            Table.at({ territories: [{ x: 0, y: 0, cardId: CUPS() }], pyramids, turn: 1 })
                .draw([], 0)
                .endTurn()
        expect(nextTurn(taken).state.machineState).toBe(MachineState.ChoosingOption)
        const stuck = nextTurn([...taken, pyramid(19, 0, -1)])
        expect(stuck.state.turn?.factionId).toBe(0)
        expect(stuck.state.machineState).toBe(MachineState.FinishingTurn)
        stuck.endTurn()
        expect(stuck.state.turn?.factionId).toBe(1)
    })

    it('passes by drawing nothing', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(0, 0, 0)],
            hands: [[CUPS()]]
        })
        table.draw([], 0)
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
        expect(table.state.factions[0]?.hand).toEqual([CUPS()])
    })
})

describe('minions', () => {
    it('are the pyramids on an activated card, and any the turn affects', () => {
        const territories = grid(Major.Lovers)
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(1, -1, -1)]
        })
        table.activate(0, 0)
        expect(table.hydrated.minionIds()).toEqual([10])
        table.use({
            kind: UseKind.Move,
            pieceId: 10,
            legs: [{ minionId: 10, distance: 1, facing: Facing.Up }]
        })
        expect(table.hydrated.minionIds()).toEqual([10])
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.North })
        expect(
            table.state.board.pyramids.filter((piece) => piece.x === 1 && piece.y === 0)
        ).toHaveLength(2)
    })

    it('include every pyramid of the colour for a card played from the hand', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0), pyramid(1, -1, -1)],
            hands: [[SWORDS()]]
        })
        table.play(SWORDS())
        expect(table.hydrated.minionIds().sort()).toEqual([1, 10])
    })
})

describe('cups', () => {
    it('create only in the space the minion targets', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[CUPS()]]
        })
        table.play(CUPS())
        const own: PowerUse = {
            kind: UseKind.CreatePyramid,
            minionId: 10,
            x: 0,
            y: 0,
            facing: Facing.Up
        }
        expect(isLegalUse(table.hydrated, own)).toBe(false)
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.Up })
        expect(table.piece(0)).toEqual(pyramid(0, 1, 0))
    })

    it('copy a targeted enemy pyramid in its orientation', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0, Facing.South)],
            hands: [[CUPS()]]
        })
        table.play(CUPS())
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, copyOf: 20 })
        expect(table.piece(15)).toEqual(pyramid(15, 1, 0, Facing.South))
    })

    it('need a small pyramid in the stash', () => {
        const smalls = [0, 1, 2, 3, 4].map((id, index) => pyramid(id, -1 + (index % 3), 1))
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0), ...smalls],
            hands: [[CUPS()]]
        })
        table.play(CUPS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.CreatePyramid,
                minionId: 10,
                x: 0,
                y: 0,
                facing: Facing.Up
            })
        ).toBe(false)
    })

    it('create territory from a spot card in an unoccupied wasteland', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 1, 0, Facing.East)],
            hands: [[CUPS(), minorCard(Suit.Rods, QUEEN)]]
        })
        table.play(CUPS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.CreateTerritory,
                minionId: 10,
                x: 2,
                y: 0,
                cardId: minorCard(Suit.Rods, QUEEN)
            })
        ).toBe(false)
        table.state.factions[0]!.hand = [RODS(5)]
        table.state.factions[0]!.handCount = 1
        table.use({ kind: UseKind.CreateTerritory, minionId: 10, x: 2, y: 0, cardId: RODS(5) })
        expect(table.territory(2, 0)?.cardId).toBe(RODS(5))
    })
})

describe('rods', () => {
    it('cannot be used by an upright minion', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[RODS()]]
        })
        table.play(RODS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.Move,
                pieceId: 10,
                legs: [{ minionId: 10, distance: 1 }]
            })
        ).toBe(false)
    })

    it('move through the void and full spaces, but may not stop there', () => {
        const territories = [
            { x: 0, y: 0, cardId: RODS(4) },
            { x: 3, y: 0, cardId: RODS(5) }
        ]
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[RODS()]]
        })
        table.play(RODS())
        const moveTo = (distance: number): PowerUse => ({
            kind: UseKind.Move,
            pieceId: 10,
            legs: [{ minionId: 10, distance }]
        })
        expect(table.hydrated.board.kindOf({ x: 1, y: 0 })).toBe(SpaceKind.Wasteland)
        expect(table.hydrated.board.kindOf({ x: 4, y: 1 })).toBe(SpaceKind.Void)
        expect(isLegalUse(table.hydrated, moveTo(3))).toBe(true)
        table.use(moveTo(3))
        expect(table.piece(10)).toEqual(pyramid(10, 3, 0, Facing.East))
    })

    it('push an enemy pyramid, which keeps its orientation', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(5, -1, 0, Facing.East), pyramid(20, 0, 0, Facing.North)],
            hands: [[RODS()]]
        })
        table.play(RODS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.Move,
                pieceId: 20,
                legs: [{ minionId: 5, distance: 2, facing: Facing.Up }]
            })
        ).toBe(false)
        table.use({ kind: UseKind.Move, pieceId: 20, legs: [{ minionId: 5, distance: 2 }] })
        expect(table.piece(20)).toEqual(pyramid(20, 2, 0, Facing.North))
    })

    it('push a territory into a wasteland, leaving the pyramids, and the void takes the stranded', () => {
        const territories = [
            { x: 0, y: 0, cardId: RODS(4) },
            { x: 1, y: 0, cardId: RODS(5) },
            { x: 2, y: 1, cardId: RODS(6) }
        ]
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(1, 1, 0), pyramid(21, 1, -1)],
            hands: [[RODS()]]
        })
        table.play(RODS())
        expect(
            isLegalUse(table.hydrated, { kind: UseKind.PushTerritory, minionId: 10, distance: 3 })
        ).toBe(false)
        table.use({ kind: UseKind.PushTerritory, minionId: 10, distance: 1 })
        expect(table.territory(2, 0)?.cardId).toBe(RODS(5))
        expect(table.piece(1)).toEqual(pyramid(1, 1, 0))
        expect(table.piece(21)).toBeUndefined()
    })

    it('push a territory only to a space next to another territory, never out from the edge', () => {
        const layout = (
            territories: { x: number; y: number; cardId: number }[],
            pyramids: ReturnType<typeof pyramid>[] = []
        ) => {
            const table = Table.at({
                territories: [
                    { x: 0, y: 0, cardId: RODS(4) },
                    { x: 1, y: 0, cardId: RODS(5) },
                    ...territories
                ],
                pyramids: [pyramid(10, 0, 0, Facing.East), ...pyramids],
                hands: [[RODS()]]
            })
            table.play(RODS())
            return table
        }
        const push = (distance: number) =>
            ({ kind: UseKind.PushTerritory, minionId: 10, distance }) as const

        // Out from the edge, the space beyond touches only the card that moves away from it.
        const edge = layout([])
        expect(isLegalUse(edge.hydrated, push(1))).toBe(false)
        expect(isLegalUse(edge.hydrated, push(2))).toBe(false)

        const beside = [{ x: 2, y: 1, cardId: RODS(6) }]
        expect(isLegalUse(layout(beside, [pyramid(15, 2, 0)]).hydrated, push(1))).toBe(false)
        const own = layout(beside, [pyramid(1, 2, 0)])
        own.use(push(1))
        expect(own.territory(2, 0)?.cardId).toBe(RODS(5))
        expect(own.piece(1)).toEqual(pyramid(1, 2, 0))
    })
})

describe('coins and swords', () => {
    it('cannot grow a major arcana', () => {
        const table = Table.at({
            territories: grid(Major.Sun),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[COINS()]]
        })
        table.play(COINS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.GrowTerritory,
                minionIds: [10],
                x: 0,
                y: 0,
                cardId: Major.Moon
            })
        ).toBe(false)
    })

    it('grow a spot card into royalty from the hand', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[COINS(), minorCard(Suit.Cups, QUEEN)]]
        })
        table.play(COINS())
        table.use({
            kind: UseKind.GrowTerritory,
            minionIds: [10],
            x: 0,
            y: 0,
            cardId: minorCard(Suit.Cups, QUEEN)
        })
        expect(table.territory(0, 0)?.cardId).toBe(minorCard(Suit.Cups, QUEEN))
        expect(table.state.discard).toContain(SPOT(Suit.Cups, 9))
    })

    it('cannot shrink a victim with no smaller pyramid to replace it', () => {
        const enemySmalls = [15, 16, 17, 18, 19].map((id, index) =>
            pyramid(id, -1 + (index % 3), -1)
        )
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(0, 0, 0, Facing.South), pyramid(20, 0, 1), ...enemySmalls],
            hands: [[SWORDS()]]
        })
        table.play(SWORDS())
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.AttackPyramid,
                minionIds: [0],
                pieceId: 20,
                damage: 1
            })
        ).toBe(false)
    })

    it('destroy a territory you hold, and its stranded neighbours go to the void', () => {
        const territories = [
            { x: 0, y: 0, cardId: SWORDS(4) },
            { x: 1, y: 0, cardId: SWORDS(5) }
        ]
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(16, 2, 0)],
            hands: [[SWORDS()]]
        })
        table.play(SWORDS())
        table.use({ kind: UseKind.AttackTerritory, minionIds: [10], x: 1, y: 0, damage: 1 })
        expect(table.territory(1, 0)).toBeUndefined()
        expect(table.piece(16)).toBeUndefined()
        expect(table.state.discard).toContain(SWORDS(5))
    })
})

describe('the last territory', () => {
    const attack = (damage: number, cardId?: number): PowerUse => ({
        kind: UseKind.AttackTerritory,
        minionIds: [10],
        x: 0,
        y: 0,
        damage,
        cardId
    })
    const struck = (use: PowerUse) =>
        Table.at({
            territories: [{ x: 0, y: 0, cardId: minorCard(Suit.Cups, KING) }],
            pyramids: [pyramid(10, 0, 0), pyramid(15, 1, 0)],
            hands: [[SWORDS(), CUPS()]]
        })
            .play(SWORDS())
            .use(use)

    it('may be shrunk, and the game goes on', () => {
        const table = struck(attack(1, CUPS()))
        expect(table.territory(0, 0)?.cardId).toBe(CUPS())
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('ends the game at once when destroyed, with everyone losing', () => {
        const table = struck(attack(2))
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect(table.state.endReason).toBe(EndReason.BoardEmptied)
        expect(table.state.result).toBe(GameResult.Draw)
        expect(table.state.winningPlayerIds).toEqual(
            table.state.players.map((player) => player.playerId)
        )
        expect(table.state.activePlayerIds).toEqual([])
        expect(table.state.board.pyramids).toEqual([])
        expect(table.actions.at(-1)).toMatchObject({ metadata: { boardEmptied: true } })
    })
})

describe('major arcana', () => {
    it('Death kills a medium with two small swords at once, needing no small to shrink to', () => {
        const enemySmalls = [15, 16, 17, 18, 19].map((id, index) =>
            pyramid(id, -1 + (index % 3), -1)
        )
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(0, 0, 0, Facing.South), pyramid(20, 0, 1), ...enemySmalls],
            hands: [[Major.Death]]
        })
        table.play(Major.Death)
        table.use({ kind: UseKind.AttackPyramid, minionIds: [0, 0], pieceId: 20, damage: 2 })
        expect(table.piece(20)).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('Strength grows a spot card straight to a major arcana', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[Major.Strength, Major.Moon]]
        })
        table.play(Major.Strength)
        table.use({
            kind: UseKind.GrowTerritory,
            minionIds: [10, 10],
            x: 0,
            y: 0,
            cardId: Major.Moon
        })
        expect(table.territory(0, 0)?.cardId).toBe(Major.Moon)
    })

    it('the Sun lays royalty straight into a wasteland', () => {
        const queen = minorCard(Suit.Swords, QUEEN)
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 1, 0, Facing.East)],
            hands: [[Major.Sun, queen]]
        })
        table.play(Major.Sun)
        table.use({ kind: UseKind.CreateTerritory, minionId: 10, x: 2, y: 0, cardId: queen })
        expect(table.territory(2, 0)?.cardId).toBe(queen)
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('the Chariot moves a pyramid through a stop in the void', () => {
        const territories = [
            { x: 0, y: 0, cardId: RODS(4) },
            { x: 0, y: 3, cardId: RODS(5) }
        ]
        const table = Table.at({
            territories,
            pyramids: [pyramid(0, 0, 0, Facing.South)],
            hands: [[Major.Chariot]]
        })
        table.play(Major.Chariot)
        table.use({
            kind: UseKind.Move,
            pieceId: 0,
            legs: [
                { minionId: 0, distance: 1 },
                { minionId: 0, distance: 1 }
            ]
        })
        expect(table.piece(0)).toEqual(pyramid(0, 0, 2, Facing.South))
    })

    it('the Chariot may return a pyramid to the full space it left, but not to a fuller one', () => {
        const outAndBack: PowerUse = {
            kind: UseKind.Move,
            pieceId: 0,
            legs: [
                { minionId: 0, distance: 1, facing: Facing.West },
                { minionId: 0, distance: 1 }
            ]
        }
        const returning = (others: number[]) => {
            const table = Table.at({
                territories: grid(),
                pyramids: [
                    pyramid(0, 0, 0, Facing.East),
                    ...others.map((pieceId) => pyramid(pieceId, 0, 0))
                ],
                hands: [[Major.Chariot]]
            })
            return table.play(Major.Chariot)
        }
        const table = returning([15, 16])
        table.use(outAndBack)
        expect(table.piece(0)).toEqual(pyramid(0, 0, 0, Facing.West))
        expect(isLegalUse(returning([15, 16, 17]).hydrated, outAndBack)).toBe(false)
    })

    it('the Chariot turns a pyramid moving itself where the first rod leaves it', () => {
        const territories = [
            { x: 0, y: 0, cardId: RODS(4) },
            { x: 2, y: 2, cardId: RODS(5) }
        ]
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.South)],
            hands: [[Major.Chariot]]
        })
        table.play(Major.Chariot)
        // A large pyramid moves up to three. Two south leaves it in the void at (0, 2); turned east there, two more reach (2, 2).
        const turned: PowerUse = {
            kind: UseKind.Move,
            pieceId: 10,
            legs: [
                { minionId: 10, distance: 2, facing: Facing.East },
                { minionId: 10, distance: 2 }
            ]
        }
        expect(legalUses(table.hydrated)).toContainEqual(turned)
        table.use(turned)
        expect(table.piece(10)).toEqual(pyramid(10, 2, 2, Facing.East))
    })

    it('the Fool plays the cards it turns over with every pyramid a minion', () => {
        const table = Table.at({
            territories: grid(Major.Fool),
            pyramids: [pyramid(10, 0, 0), pyramid(1, 1, 1, Facing.North)],
            deck: [CUPS(7), RODS(8)]
        })
        table.activate(0, 0)
        // The player turns each card over, as a draw.
        expect(table.state.discard).toEqual([])
        table.turnOver()
        expect(table.state.discard).toEqual([RODS(8)])
        expect(table.hydrated.minionIds().sort()).toEqual([1, 10])
        table.use({ kind: UseKind.Move, pieceId: 1, legs: [{ minionId: 1, distance: 1 }] })
        table.turnOver()
        expect(table.state.discard).toEqual([RODS(8), CUPS(7)])
        expect(table.state.machineState).toBe(MachineState.UsingPowers)
    })

    it('the Fool’s cards must be turned over, though the power of each may be skipped', () => {
        const setup = {
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[Major.Fool]],
            deck: [CUPS(7), RODS(8)]
        }
        expect(() =>
            Table.at(setup).act({ type: ActionType.SkipPower, play: Major.Fool })
        ).toThrow()
        const table = Table.at(setup).play(Major.Fool)
        expect(() => table.skip()).toThrow()
        table.turnOver().skip()
        expect(() => table.skip()).toThrow()
        table.turnOver().skip()
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('the Fool is not shuffled back in to turn itself over, and is skipped with nothing left', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[Major.Fool]],
            deck: [],
            discard: []
        }).play(Major.Fool)
        expect(() => table.turnOver()).toThrow()
        table.skip()
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
        expect(table.state.discard).toEqual([Major.Fool])
    })

    it('what the Fool turned over is shuffled back in, but not the Fool', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[Major.Fool]],
            deck: [],
            discard: [CUPS(7)]
        }).play(Major.Fool)
        table.turnOver().skip().turnOver()
        expect(table.state.discard).toEqual([Major.Fool, CUPS(7)])
        table.skip()
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('the World copying the Fool is not shuffled back in either', () => {
        const table = Table.at({
            territories: grid(Major.Fool),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[Major.World]],
            deck: [],
            discard: []
        }).play(Major.World)
        table.use({ kind: UseKind.Copy, x: 0, y: 0 })
        expect(() => table.turnOver()).toThrow()
        table.skip()
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })

    it('the Wheel of Fortune creates territory from the draw pile', () => {
        const table = Table.at({
            territories: grid(Major.WheelOfFortune),
            pyramids: [pyramid(10, 0, 0), pyramid(11, 1, 0, Facing.East)],
            deck: [Major.World]
        })
        table.activate(1, 0)
        table.skip()
        const table2 = Table.at({
            territories: grid(Major.WheelOfFortune),
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(1, 1, 0, Facing.East)],
            deck: [Major.World]
        })
        table2.activate(0, 0)
        expect(
            isLegalUse(table2.hydrated, {
                kind: UseKind.CreateTerritory,
                minionId: 10,
                x: 1,
                y: 0,
                fromDrawPile: true
            })
        ).toBe(false)
    })

    it('the Hierophant replaces a targeted enemy with a pyramid of yours of its size', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0, Facing.South)],
            hands: [[Major.Hierophant]]
        })
        table.play(Major.Hierophant)
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.Replace,
                minionId: 10,
                pieceId: 10,
                facing: Facing.Up
            })
        ).toBe(false)
        table.use({ kind: UseKind.Replace, minionId: 10, pieceId: 20, facing: Facing.West })
        expect(table.piece(20)).toBeUndefined()
        expect(table.piece(5)).toEqual(pyramid(5, 1, 0, Facing.West))
    })

    it('the Hermit sends a targeted pyramid to any empty space, and a territory to any wasteland', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [
                pyramid(10, 0, 0, Facing.East),
                pyramid(20, 1, 0, Facing.South),
                pyramid(16, -1, -1)
            ],
            hands: [[Major.Hermit]]
        })
        table.play(Major.Hermit)
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.RelocatePyramid,
                minionId: 10,
                pieceId: 20,
                x: -1,
                y: -1
            })
        ).toBe(false)
        table.use({ kind: UseKind.RelocatePyramid, minionId: 10, pieceId: 20, x: 0, y: -2 })
        expect(table.piece(20)).toEqual(pyramid(20, 0, -2, Facing.South))
    })

    it('the Empress adds a pyramid past the limit of three', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [
                pyramid(10, 0, 0, Facing.East),
                pyramid(15, 1, 0),
                pyramid(16, 1, 0),
                pyramid(17, 1, 0)
            ],
            hands: [[Major.Empress]]
        })
        table.play(Major.Empress)
        table.skip()
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.Up })
        expect(
            table.state.board.pyramids.filter((piece) => piece.x === 1 && piece.y === 0)
        ).toHaveLength(4)
    })

    it('Justice trades hands only with another colour', () => {
        const table = Table.at({
            territories: grid(Major.Justice),
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0)],
            hands: [[CUPS()], [RODS(), RODS(3)]]
        })
        table.activate(0, 0)
        expect(isLegalUse(table.hydrated, { kind: UseKind.Trade, minionId: 10, pieceId: 10 })).toBe(
            false
        )
        table.use({ kind: UseKind.Trade, minionId: 10, pieceId: 20 })
        expect(table.state.factions[0]?.hand).toEqual([RODS(), RODS(3)])
        expect(table.state.factions[1]?.hand).toEqual([CUPS()])
    })

    it('the Tower shrinks a territory to a card from the discard pile', () => {
        const table = Table.at({
            territories: grid(minorCard(Suit.Cups, KING)),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[Major.Tower]],
            discard: [RODS(6)]
        })
        table.play(Major.Tower)
        table.skip()
        table.use({
            kind: UseKind.AttackTerritory,
            minionIds: [10],
            x: 0,
            y: 0,
            damage: 1,
            cardId: RODS(6),
            fromDiscard: true
        })
        expect(table.territory(0, 0)?.cardId).toBe(RODS(6))
    })

    it('the Moon enters a full space only to thin it', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [
                pyramid(10, -1, 0, Facing.East),
                pyramid(15, 0, 0),
                pyramid(16, 0, 0),
                pyramid(17, 0, 0)
            ],
            hands: [[Major.Moon]]
        })
        table.play(Major.Moon)
        table.use({
            kind: UseKind.Move,
            pieceId: 10,
            legs: [{ minionId: 10, distance: 1, facing: Facing.Up }]
        })
        expect(() => table.skip()).toThrow()
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.AttackTerritory,
                minionIds: [10],
                x: 1,
                y: 0,
                damage: 1
            })
        ).toBe(false)
        table.use({ kind: UseKind.AttackPyramid, minionIds: [10], pieceId: 15, damage: 1 })
        expect(
            table.state.board.pyramids.filter((piece) => piece.x === 0 && piece.y === 0)
        ).toHaveLength(3)
    })

    it('the Moon stays out of a space holding four, which its sword would leave at four', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [
                pyramid(10, -1, 0, Facing.East),
                ...[15, 16, 17, 18].map((pieceId) => pyramid(pieceId, 0, 0))
            ],
            hands: [[Major.Moon]]
        })
        table.play(Major.Moon)
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.Move,
                pieceId: 10,
                legs: [{ minionId: 10, distance: 1, facing: Facing.Up }]
            })
        ).toBe(false)
    })

    it('Judgement draws as many cards as the minion has pips', () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [pyramid(5, 0, 0)],
            hands: [[Major.Judgement]],
            discard: [CUPS(3), CUPS(4), CUPS(5)]
        })
        table.play(Major.Judgement)
        expect(
            isLegalUse(table.hydrated, {
                kind: UseKind.Recall,
                minionId: 5,
                cardIds: [CUPS(3), CUPS(4), CUPS(5)]
            })
        ).toBe(false)
        table.use({ kind: UseKind.Recall, minionId: 5, cardIds: [Major.Judgement, CUPS(5)] })
        expect(table.state.factions[0]?.hand).toEqual([Major.Judgement, CUPS(5)])
    })

    it('the World takes on another major arcana on the board', () => {
        const territories = grid(Major.World).map((territory) =>
            territory.x === 1 && territory.y === 1
                ? { ...territory, cardId: Major.Death }
                : territory
        )
        const table = Table.at({
            territories,
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0)]
        })
        table.activate(0, 0)
        expect(isLegalUse(table.hydrated, { kind: UseKind.Copy, x: 0, y: 0 })).toBe(false)
        table.use({ kind: UseKind.Copy, x: 1, y: 1 })
        table.use({ kind: UseKind.AttackPyramid, minionIds: [10, 10], pieceId: 20, damage: 2 })
        expect(table.piece(20)).toBeUndefined()
    })
})

describe('challenges', () => {
    it('are won with the target score at the end of the next turn', () => {
        const majors = [Major.Sun, Major.Moon, Major.Star]
        const territories = majors.map((cardId, index) => ({ x: index, y: 0, cardId }))
        const table = Table.at({
            territories,
            pyramids: territories.map((t, index) => pyramid(index, t.x, t.y))
        })
        table.draw([], 0).endTurn(true)
        expect(table.state.challenge).toEqual({ factionId: 0, lastTurn: false })
        table.act({ type: ActionType.PlacePyramid, x: 3, y: 0, facing: Facing.Up }).endTurn()
        table.draw([], 0).endTurn()
        expect(table.state.endReason).toBe(EndReason.Challenge)
        expect(table.state.winningPlayerIds).toEqual([table.state.factions[0]?.playerId])
        expect(endTurnMetadata(table.actions)).toMatchObject({
            endReason: EndReason.Challenge,
            winningPlayerIds: [table.state.factions[0]?.playerId]
        })
    })

    it('fail without it, and in a two-player game the opponent wins', () => {
        const table = Table.at({ territories: grid(), pyramids: [pyramid(0, 0, 0)] })
        table.draw([], 0).endTurn(true)
        table.act({ type: ActionType.PlacePyramid, x: 1, y: 1, facing: Facing.Up }).endTurn()
        table.draw([], 0).endTurn()
        expect(table.state.endReason).toBe(EndReason.LastStanding)
        expect(table.state.winningPlayerIds).toEqual([table.state.factions[1]?.playerId])
        expect(endTurnMetadata(table.actions)).toMatchObject({
            endReason: EndReason.LastStanding,
            winningPlayerIds: [table.state.factions[1]?.playerId]
        })
    })

    it.each([false, true])(
        'cannot be put off by rolling for the Star Wheel (starWheel: %s)',
        (starWheel) => {
            const table = Table.at({
                config: { starWheel },
                territories: grid(),
                pyramids: [pyramid(0, 0, 0)]
            })
            const sign = (segment: number) => {
                if (starWheel) table.act({ type: ActionType.MoveZodiac, segment })
            }
            sign(1)
            table.draw([], 0).endTurn(true)
            sign(1)
            table.act({ type: ActionType.PlacePyramid, x: 1, y: 1, facing: Facing.Up }).endTurn()
            sign(2)
            table.draw([], 0)
            expect(() => table.act({ type: ActionType.RollZodiac, revealsInfo: true })).toThrow()
            table.endTurn()
            expect(table.state.factions[0]?.eliminated).toBe(true)
        }
    )

    it('eliminate a failed challenger and play on with three', () => {
        const table = Table.at({
            players: 3,
            territories: grid(),
            pyramids: [pyramid(0, 0, 0)],
            hands: [[CUPS()]]
        })
        expect(table.hydrated.seats[0]).toBe(0)
        table.draw([], 0).endTurn(true)
        for (let turn = 0; turn < 2; turn++) {
            table.act({ type: ActionType.PlacePyramid, x: turn, y: 1, facing: Facing.Up }).endTurn()
        }
        table.draw([], 0).endTurn()
        expect(table.state.factions[0]?.eliminated).toBe(true)
        expect(table.state.discard).toContain(CUPS())
        expect(table.state.board.pyramids.some((piece) => piece.id === 0)).toBe(false)
        expect(table.state.machineState).toBe(MachineState.ChoosingOption)
    })
})

describe('repetition', () => {
    function shuffleBack(repetition: Repetition) {
        const table = Table.at({
            config: { repetition },
            territories: grid(),
            pyramids: [pyramid(0, 0, 0), pyramid(15, 1, 1)]
        })
        const flip = (pieceId: number, facing: Facing) => table.orient(pieceId, facing).endTurn()
        return { table, flip }
    }

    it('draws the game on the third repetition', () => {
        const { table, flip } = shuffleBack(Repetition.Draw)
        for (let round = 0; round < 2; round++) {
            flip(0, Facing.North)
            flip(15, Facing.North)
            flip(0, Facing.Up)
            flip(15, Facing.Up)
        }
        const everyone = table.state.players.map((player) => player.playerId)
        expect(table.state.endReason).toBe(EndReason.Repetition)
        expect(table.state.result).toBe(GameResult.Draw)
        expect(table.state.winningPlayerIds).toEqual(everyone)
        expect(endTurnMetadata(table.actions)).toMatchObject({
            endReason: EndReason.Repetition,
            winningPlayerIds: everyone
        })
    })

    it.each([
        { sides: Sides.FreeForAll, players: 3, winners: [1, 2] },
        { sides: Sides.Teams, players: 4, winners: [0, 1, 2, 3] }
    ])(
        'shares a draw among the $sides players still in the game',
        ({ sides, players, winners }) => {
            const { state } = startGame(createGame({ sides }, playerIdsFor(players)))
            const table = hydrate(state)
            table.eliminate(0)
            table.declareDraw(EndReason.Repetition)
            const playerOf = (factionId: number) => table.faction(factionId).playerId
            expect(table.winningPlayerIds.toSorted()).toEqual(winners.map(playerOf).toSorted())
        }
    )

    it('offers the next colour a refresh after a repeat', () => {
        const { table, flip } = shuffleBack(Repetition.Refresh)
        flip(0, Facing.North)
        flip(15, Facing.North)
        flip(0, Facing.Up)
        expect(table.state.machineState).toBe(MachineState.ChoosingOption)
        flip(15, Facing.Up)
        expect(table.state.machineState).toBe(MachineState.RefreshingFirst)
    })

    it('forbids ending a turn in an earlier position under no repeats', () => {
        const { table, flip } = shuffleBack(Repetition.Superko)
        flip(0, Facing.North)
        flip(15, Facing.North)
        flip(0, Facing.Up)
        table.orient(15, Facing.Up)
        expect(() => table.endTurn()).toThrow()
        table.endTurn(true)
        expect(table.state.challenge?.factionId).toBe(1)
    })

    it.each([
        { type: ActionType.SkipPower },
        { type: ActionType.DrawCards, discards: [], drawCount: 0 }
    ])('plays no card with a refresh taken by $type', (refresh) => {
        const table = Table.at({
            config: { repetition: Repetition.Refresh },
            territories: grid(),
            pyramids: [pyramid(0, 0, 0), pyramid(15, 1, 1)],
            hands: [[Major.Strength, Major.Death]]
        })
        for (const facing of [Facing.North, Facing.Up]) {
            table.orient(0, facing).endTurn().orient(15, facing).endTurn()
        }
        expect(table.state.machineState).toBe(MachineState.RefreshingFirst)
        expect(() => table.act({ ...refresh, play: Major.Strength })).toThrow()
        expect(table.act(refresh).state.machineState).toBe(MachineState.ChoosingOption)
    })

    describe('a trade of hands under no repeats', () => {
        const trade = (minionId: number, pieceId: number): PowerUse => ({
            kind: UseKind.Trade,
            minionId,
            pieceId
        })

        // The first colour has traded hands by the card both stand on, and the second has
        // activated it to trade them back.
        function tradedOnce(cardId: Major, hands: number[][]) {
            const table = Table.at({
                config: { repetition: Repetition.Superko },
                territories: grid(cardId),
                pyramids: [pyramid(5, 0, 0), pyramid(20, 0, 0)],
                hands
            })
            const activate = () => {
                table.activate(0, 0)
                return cardId === Major.HangedMan ? table.skip() : table
            }
            activate().use(trade(5, 20))
            if (cardId === Major.Justice) table.skip()
            table.endTurn()
            return activate()
        }

        it('is refused where it brings back an earlier position', () => {
            const table = tradedOnce(Major.HangedMan, [[CUPS()], [RODS()]])
            expect(() => table.use(trade(20, 5))).toThrow()
            expect(table.state.factions[1]?.hand).toEqual([CUPS()])
        })

        it('is allowed where the hands differ in size', () => {
            const table = Table.at({
                config: { repetition: Repetition.Superko },
                territories: grid(Major.HangedMan),
                pyramids: [pyramid(5, 0, 0), pyramid(20, 0, 0)],
                hands: [[CUPS()], [RODS(), RODS(3)]]
            })
            expect(() => table.activate(0, 0).skip().use(trade(5, 20)).endTurn()).not.toThrow()
        })

        it('is allowed where a power left can still change the position', () => {
            const table = tradedOnce(Major.Justice, [[CUPS()], [RODS()]])
            table.use(trade(20, 5))
            table.use({
                kind: UseKind.AttackPyramid,
                minionIds: [20],
                pieceId: 5,
                damage: 2
            })
            expect(() => table.endTurn()).not.toThrow()
        })

        it('leaves the repeat alone under the other rules', () => {
            const table = Table.at({
                config: { repetition: Repetition.Standard },
                territories: grid(Major.HangedMan),
                pyramids: [pyramid(5, 0, 0), pyramid(20, 0, 0)],
                hands: [[CUPS()], [RODS()]]
            })
            table.activate(0, 0).skip().use(trade(5, 20)).endTurn()
            expect(() => table.activate(0, 0).skip().use(trade(20, 5)).endTurn()).not.toThrow()
        })
    })
})

describe('the Star Wheel', () => {
    it.each([
        [true, 4],
        [false, 5]
    ])('sets a small pyramid of each colour aside from the start (%s)', (starWheel, small) => {
        const { hydrated } = Table.at({ config: { starWheel }, territories: grid() })
        expect(hydrated.starWheel).toBe(starWheel)
        for (const { id } of hydrated.factions) {
            expect(hydrated.stash(id, PyramidSize.Small)).toHaveLength(small)
        }
    })

    it('moves the zodiac pyramid one to three segments clockwise after its first placing', () => {
        const table = Table.at({ config: { starWheel: true }, territories: grid() })
        table.act({ type: ActionType.MoveZodiac, segment: 11 })
        expect(table.state.factions[0]?.zodiac?.segment).toBe(11)
        expect(table.state.machineState).toBe(MachineState.ChoosingOption)
        expect(table.state.factions[0]?.handCount).toBe(0)
    })

    it('gives the minion that used its segment’s power one more use at the end of the turn', () => {
        const table = Table.at({
            config: { starWheel: true },
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[CUPS(), RODS()]]
        })
        table.act({ type: ActionType.MoveZodiac, segment: 4 })
        table.play(CUPS())
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.Up })
        expect(table.state.machineState).toBe(MachineState.UsingPowers)
        expect(table.hydrated.minionIds()).toEqual([10])
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.North })
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
        expect(table.state.board.pyramids.filter((piece) => piece.x === 1)).toHaveLength(2)
    })

    it('gives no bonus for a power of another colour', () => {
        const table = Table.at({
            config: { starWheel: true },
            territories: grid(),
            pyramids: [pyramid(10, 0, 0, Facing.East)],
            hands: [[CUPS()]]
        })
        table.act({ type: ActionType.MoveZodiac, segment: 1 })
        table.play(CUPS())
        table.use({ kind: UseKind.CreatePyramid, minionId: 10, x: 1, y: 0, facing: Facing.Up })
        expect(table.state.machineState).toBe(MachineState.FinishingTurn)
    })
})

describe('bidding for first place', () => {
    function bidAll(sides: Sides, bids: number[]) {
        const { game, state } = startGame(createGame({ sides }))
        state.factions.forEach((faction, index) => {
            const cardId = bids[index]
            if (cardId === undefined) throw Error('A bid for every colour')
            faction.hand = [cardId]
            faction.handCount = 1
        })
        let after = state
        for (const faction of state.factions) {
            const bid = {
                ...actionBase(game, faction.playerId),
                type: ActionType.Bid,
                factionId: faction.id,
                cardId: faction.hand?.[0]
            }
            after = engine.executeCanonicalAction({ game, state: after, action: bid }).updatedState
        }
        return { before: state, after }
    }

    it('reseats a two-colour player whose second colour bid best ahead of their first', () => {
        const { before, after } = bidAll(Sides.TwoColours, [
            minorCard(Suit.Cups, 2),
            minorCard(Suit.Rods, KING),
            Major.World,
            minorCard(Suit.Coins, QUEEN)
        ])
        const [first, second] = before.turnManager.turnOrder
        expect(hydrate(before).seats).toEqual([0, 1, 2, 3])
        expect(after.turnManager.turnOrder).toEqual([first, second])
        expect(hydrate(after).seats).toEqual([2, 1, 0, 3])
        expect(after.factions.map((faction) => faction.playerSeat)).toEqual([1, 0, 0, 1])
        expect(after.machineState).toBe(MachineState.TakingBidCards)
        expect(after.turn?.factionId).toBe(3)
    })

    it('ends the game, all sharing it, when the bids tie and a hand is left empty', () => {
        const { game, state } = startGame(createGame())
        const kings = [minorCard(Suit.Cups, KING), minorCard(Suit.Rods, KING)]
        state.factions.forEach((faction, index) => {
            const king = kings[index]
            assertExists(king, 'A king for each colour')
            faction.hand = [king]
            faction.handCount = 1
        })
        let after = state
        const processed: GameAction[] = []
        for (const faction of state.factions) {
            const bid = {
                ...actionBase(game, faction.playerId),
                type: ActionType.Bid,
                factionId: faction.id,
                cardId: faction.hand?.[0]
            }
            const result = engine.executeCanonicalAction({ game, state: after, action: bid })
            after = result.updatedState
            processed.push(...result.processedActions)
        }
        expect(after.endReason).toBe(EndReason.BiddingExhausted)
        expect(after.result).toBe(GameResult.Draw)
        expect(after.winningPlayerIds).toEqual(after.players.map((player) => player.playerId))
        expect(revealed(processed)).toMatchObject({ tie: true, exhausted: true })
    })
})
