import { describe, expect, it } from 'vitest'
import { Major, minorCard, Suit } from '../model/cards.js'
import { Facing } from '../model/pyramids.js'
import { type PowerUse, UseKind } from '../model/uses.js'
import { MachineState } from './states.js'
import { ActionType } from './actions.js'
import { pyramid, type PositionSetup, Table } from './tests/position.js'
import type { GnosticaProjectedState } from '../model/gameState.js'

const CUPS = (rank = 2) => minorCard(Suit.Cups, rank)
const RODS = (rank = 2) => minorCard(Suit.Rods, rank)

function grid(centre: number = minorCard(Suit.Cups, 9)) {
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

// What a play and the step after it leave, whichever way they were sent: everything but the
// state's own id and what it records of the actions that led there.
function outcome(state: GnosticaProjectedState) {
    const { actionCount: _count, actionChecksum: _checksum, id: _id, ...rest } = state
    return rest
}

// The same step, taken after a separate play and carrying the play.
function bothWays(setup: PositionSetup, cardId: number, step: (table: Table) => Table) {
    const separate = Table.at(setup).play(cardId)
    step(separate)
    const carried = Table.at(setup)
    const act = carried.act.bind(carried)
    carried.act = (fields) => act({ ...fields, play: cardId })
    step(carried)
    return { separate, carried }
}

const create: PowerUse = {
    kind: UseKind.CreatePyramid,
    minionId: 10,
    x: 1,
    y: 0,
    facing: Facing.Up
}

describe('a play carried by the step after it', () => {
    const cups: PositionSetup = {
        territories: grid(),
        pyramids: [pyramid(10, 0, 0, Facing.East)],
        hands: [[CUPS(), RODS()]]
    }

    it('plays the card and uses its power in one action, as a play and then the use would', () => {
        const { separate, carried } = bothWays(cups, CUPS(), (table) => table.use(create))
        expect(outcome(carried.state)).toEqual(outcome(separate.state))
        expect(carried.state.actionCount).toBe(separate.state.actionCount - 1)
        expect(carried.state.discard).toEqual([CUPS()])
        expect(carried.piece(0)).toEqual(pyramid(0, 1, 0))
    })

    it('plays the card and skips its power, as for a card with nothing to use', () => {
        for (const rest of [false, true]) {
            const { separate, carried } = bothWays(cups, CUPS(), (table) => table.skip(rest))
            expect(outcome(carried.state)).toEqual(outcome(separate.state))
            expect(carried.state.machineState).toBe(MachineState.FinishingTurn)
        }
    })

    it("plays the Fool and turns over the draw pile's top card", () => {
        const setup: PositionSetup = {
            territories: grid(),
            pyramids: [pyramid(10, 0, 0), pyramid(1, 1, 1, Facing.North)],
            hands: [[Major.Fool]],
            deck: [CUPS(7), RODS(8)]
        }
        const { separate, carried } = bothWays(setup, Major.Fool, (table) => table.turnOver())
        expect(outcome(carried.state)).toEqual(outcome(separate.state))
        expect(carried.state.discard).toEqual([Major.Fool, RODS(8)])
    })

    it('plays the High Priestess and draws with it', () => {
        const setup: PositionSetup = {
            territories: grid(),
            pyramids: [pyramid(10, 0, 0)],
            hands: [[Major.HighPriestess, CUPS(), RODS()]]
        }
        const { separate, carried } = bothWays(setup, Major.HighPriestess, (table) =>
            table.draw([CUPS()], 2)
        )
        expect(outcome(carried.state)).toEqual(outcome(separate.state))
        expect(carried.state.factions[0]?.handCount).toBe(3)
    })

    it('is refused for a step the play would not allow', () => {
        const table = Table.at(cups)
        // A rod's power is a move, not a create
        expect(() => table.act({ type: ActionType.UsePower, use: create, play: RODS() })).toThrow()
        // The Fool's turn-over needs the Fool
        expect(() =>
            table.act({ type: ActionType.TurnOverCard, revealsInfo: true, play: CUPS() })
        ).toThrow()
        expect(table.state.factions[0]?.hand).toEqual([CUPS(), RODS()])
        expect(table.state.machineState).toBe(MachineState.ChoosingOption)
    })

    it('is refused for a card not in the hand', () => {
        const table = Table.at(cups)
        expect(() => table.act({ type: ActionType.UsePower, use: create, play: CUPS(3) })).toThrow()
    })

    it('is refused once a card is already in play', () => {
        const table = Table.at(cups).play(CUPS())
        expect(() => table.act({ type: ActionType.SkipPower, rest: false, play: RODS() })).toThrow()
        expect(table.state.factions[0]?.hand).toEqual([RODS()])
    })
})
