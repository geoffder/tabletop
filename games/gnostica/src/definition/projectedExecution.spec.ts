import { assert, type Visibility } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { Major, minorCard, Suit } from '../model/cards.js'
import { GnosticaGameStateValidator } from '../model/gameState.js'
import { Facing } from '../model/pyramids.js'
import { UseKind } from '../model/uses.js'
import { ActionType } from './actions.js'
import { Repetition } from './config.js'
import { GnosticaRuntime } from './runtime.js'
import { actionBase, engine, userAction } from './tests/playthrough.js'
import { grid, pyramid, Table } from './tests/position.js'

const CUPS = (rank = 2) => minorCard(Suit.Cups, rank)
const RODS = (rank = 2) => minorCard(Suit.Rods, rank)

// A step taken by the player whose turn it is, both as the host takes it and as their own
// client applies it ahead of the host: on the state projected for them, under the projected
// execution guard. The client's result is the host's, as that player sees it; an action the
// host refuses, the client refuses too, rather than leaving it to the host.
function bothWays(table: Table, fields: { type: ActionType; [key: string]: unknown }) {
    const turn = table.state.turn
    assert(turn !== undefined, 'A turn is being taken')
    const faction = table.state.factions.find((candidate) => candidate.id === turn.factionId)
    assert(faction !== undefined, 'The colour to move is at the table')
    const perspective: Visibility.Perspective = { kind: 'player', playerId: faction.playerId }
    const { game, state } = table
    assert(GnosticaGameStateValidator.Check(state), 'The test game is canonical')
    const config = { config: game.config }
    const projected = GnosticaRuntime.visibility.state.project(state, perspective, config)
    const action = userAction({
        ...actionBase(game, faction.playerId),
        factionId: faction.id,
        ...fields
    })
    const onClient = () => engine.execute({ action, state: projected, game, perspective })
    const onHost = () => engine.executeCanonicalAction({ action, state, game })
    return {
        same() {
            const host = onHost().updatedState
            assert(GnosticaGameStateValidator.Check(host), 'The host keeps a whole state')
            const seen = GnosticaRuntime.visibility.state.project(host, perspective, config)
            expect(onClient().updatedState).toEqual(seen)
        },
        leftToHost() {
            expect(onHost).not.toThrow()
            expect(onClient).toThrow(/hidden|Projected execution/)
        },
        refused() {
            expect(onHost).toThrow()
            expect(onClient).toThrow()
            expect(onClient).not.toThrow(/Projected execution/)
        }
    }
}

describe("a player's own client applying a step ahead of the host", () => {
    const cups = {
        territories: grid(),
        pyramids: [pyramid(10, 0, 0, Facing.East)],
        hands: [[CUPS(), RODS()], [CUPS(3)]]
    }
    const create = {
        kind: UseKind.CreatePyramid,
        minionId: 10,
        x: 1,
        y: 0,
        facing: Facing.Up
    }

    it('plays a card with its first power used', () => {
        bothWays(Table.at(cups), { type: ActionType.UsePower, use: create, play: CUPS() }).same()
    })

    it('plays a card with its power skipped', () => {
        const skip = { type: ActionType.SkipPower, play: CUPS() }
        bothWays(Table.at(cups), skip).same()
    })

    it('refuses a play carried by a step the card does not lead to', () => {
        const wrong = { type: ActionType.UsePower, use: create, play: RODS() }
        bothWays(Table.at(cups), wrong).refused()
    })

    it("moves a pyramid into a full space for the Moon's sword to thin", () => {
        const table = Table.at({
            territories: grid(),
            pyramids: [
                pyramid(10, -1, 0, Facing.East),
                pyramid(15, 0, 0),
                pyramid(16, 0, 0),
                pyramid(17, 0, 0)
            ],
            hands: [[Major.Moon], [CUPS(3)]]
        })
        table.play(Major.Moon)
        const legs = [{ minionId: 10, distance: 1, facing: Facing.Up }]
        const move = { kind: UseKind.Move, pieceId: 10, legs }
        bothWays(table, { type: ActionType.UsePower, use: move }).same()
    })

    describe('under no repeats', () => {
        // Each colour turns its pyramid away and back, the last turn bringing back the start.
        function shuffledBack() {
            const table = Table.at({
                config: { repetition: Repetition.Superko },
                territories: grid(),
                pyramids: [pyramid(0, 0, 0), pyramid(15, 1, 1)],
                hands: [[CUPS(3)], [CUPS(4)]]
            })
            const flip = (pieceId: number, facing: Facing) =>
                table.orient(pieceId, facing).endTurn()
            flip(0, Facing.North)
            flip(15, Facing.North)
            flip(0, Facing.Up)
            return table.orient(15, Facing.Up)
        }

        it('ends a turn that brings back no earlier position', () => {
            bothWays(shuffledBack(), { type: ActionType.EndTurn, challenge: true }).same()
        })

        it('refuses to end a turn in an earlier position', () => {
            bothWays(shuffledBack(), { type: ActionType.EndTurn, challenge: false }).refused()
        })

        // The colours trade hands, then the second is about to trade them back.
        function tradingBack(cardId: Major) {
            const table = Table.at({
                config: { repetition: Repetition.Superko },
                territories: grid(cardId),
                pyramids: [pyramid(5, 0, 0), pyramid(20, 0, 0)],
                hands: [[CUPS(3)], [CUPS(4)]]
            })
            const use = { kind: UseKind.Trade, minionId: 5, pieceId: 20 }
            const trade = { type: ActionType.UsePower, revealsInfo: true }
            const activate = () => {
                table.activate(0, 0)
                return cardId === Major.HangedMan ? table.skip() : table
            }
            activate().act({ ...trade, use })
            if (cardId === Major.Justice) table.skip()
            table.endTurn()
            return bothWays(activate(), { ...trade, use: { ...use, minionId: 20, pieceId: 5 } })
        }

        it('refuses a trade back to an earlier position', () => {
            tradingBack(Major.HangedMan).refused()
        })

        it('leaves to the host a trade the sword after it can follow', () => {
            tradingBack(Major.Justice).leftToHost()
        })
    })
})
