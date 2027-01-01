import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType, Facing, UseKind } from '@tabletop/gnostica'
import { describeMove, type Describer } from './describe.js'

const NAMES = ['Alice', 'Bob']
const names: Describer = {
    factionName: (factionId) => NAMES[factionId] ?? '',
    possessive: (factionId) => `${NAMES[factionId]}'s`,
    playerName: (playerId) => playerId,
    samePlayer: (a, b) => a === b,
    colorOf: (factionId) => (factionId === 0 ? 'red' : 'blue'),
    factionOf: () => 0,
    tableFacing: (facing) => facing
}

function taken(type: ActionType, more: object = {}): GameAction {
    const own = { factionId: 0, ...more }
    return { id: 'a', gameId: 'game', source: ActionSource.User, playerId: 'p1', type, ...own }
}
const used = (use: object, metadata: object) => taken(ActionType.UsePower, { use, metadata })

const MOVES: [string, GameAction][] = [
    ['bid The Fool', taken(ActionType.Bid, { cardId: 0 })],
    ['took The Fool and The Magician', taken(ActionType.TakeBidCards, { cardIds: [0, 1] })],
    ['placed a small pyramid', taken(ActionType.PlacePyramid)],
    ['activated a card', taken(ActionType.ActivateCard)],
    ['played The Fool', taken(ActionType.PlayCard, { cardId: 0 })],
    [
        'discarded The Fool and The Magician, drawing 2',
        taken(ActionType.DrawCards, { discards: [0, 1], drawCount: 2 })
    ],
    ['passed', taken(ActionType.DrawCards, { discards: [], drawCount: 0 })],
    [
        'turned their medium pyramid to point right',
        taken(ActionType.Orient, { pieceId: 5, facing: Facing.East })
    ],
    [
        "replaced Bob's medium pyramid with one of their own",
        taken(ActionType.UsePower, { use: { kind: UseKind.Replace, pieceId: 20 } })
    ],
    [
        "replaced Bob's medium pyramid on The Fool with one of their own",
        used(
            { kind: UseKind.Replace, pieceId: 20 },
            { removed: [{ id: 20 }], swapped: { from: 20, to: 5 }, card: 0 }
        )
    ],
    [
        'grew their small pyramid to medium on The Fool',
        used({ kind: UseKind.GrowPyramid, pieceId: 0 }, { swapped: { from: 0, to: 5 }, card: 0 })
    ],
    [
        "shrank Bob's medium pyramid to small on The Fool",
        used(
            { kind: UseKind.AttackPyramid, pieceId: 20, damage: 1 },
            { swapped: { from: 20, to: 15 }, card: 0 }
        )
    ],
    [
        "destroyed Bob's medium pyramid on The Fool; their small pyramid was lost to the void",
        used(
            { kind: UseKind.AttackPyramid, pieceId: 20, damage: 2 },
            { removed: [{ id: 20 }, { id: 0 }], card: 0 }
        )
    ],
    [
        "added a small pyramid on The Fool, a twin for Bob's medium pyramid",
        used({ kind: UseKind.CreatePyramid, copyOf: 20 }, { added: 15, card: 0 })
    ],
    ['skipped a power', taken(ActionType.SkipPower)],
    ['played The Fool and skipped its power', taken(ActionType.SkipPower, { play: 0 })],
    ['ended their turn', taken(ActionType.EndTurn, { challenge: false })],
    ['called a challenge', taken(ActionType.EndTurn, { challenge: true })]
]

describe('the words for a move', () => {
    it.each(MOVES)('%s', (words, action) => {
        expect(describeMove(action, names)).toBe(words)
    })
})
