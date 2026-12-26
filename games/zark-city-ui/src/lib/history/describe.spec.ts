import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType } from '@tabletop/zark-city'
import { describeMove } from './describe.js'

function taken(type: ActionType, more: object = {}): GameAction {
    const own = { factionId: 0, ...more }
    return { id: 'a', gameId: 'game', source: ActionSource.User, playerId: 'p1', type, ...own }
}

const MOVES: [string, GameAction][] = [
    ['bid Four of Stars', taken(ActionType.Bid, { cardId: 3 })],
    ['laid a starting card', taken(ActionType.PlaceStarter)],
    ['drew a card', taken(ActionType.DrawCard)],
    ['drew 3 more', taken(ActionType.DrawMore)],
    ['grew a pyramid', taken(ActionType.Grow)],
    ['spawned a small pyramid', taken(ActionType.Spawn)],
    ['built Four of Stars', taken(ActionType.Build, { cardId: 3 })],
    ['hatched Four of Stars', taken(ActionType.Hatch, { cardId: 3 })],
    ['moved a pyramid', taken(ActionType.Move)],
    ['flew a card with Four of Stars', taken(ActionType.Fly, { aceId: 3 })],
    [
        'demolished a small with Four of Stars',
        taken(ActionType.Attack, { pieceId: 0, cardIds: [3] })
    ],
    ['discarded 1 card down to six', taken(ActionType.Discard, { cardIds: [3] })]
]

describe('the words for a move', () => {
    it.each(MOVES)('%s', (words, action) => {
        expect(describeMove(action)).toBe(words)
    })
})
