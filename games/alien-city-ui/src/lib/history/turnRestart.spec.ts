import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType } from '@tabletop/alien-city'
import { turnRestart } from './turnRestart.js'

function action(index: number, type: ActionType, playerId: string): GameAction {
    return { id: `a${index}`, gameId: 'game', type, playerId, source: ActionSource.User, index }
}

const history = [
    action(0, ActionType.Build, 'other'),
    action(1, ActionType.SkipCap, 'other'),
    action(2, ActionType.Build, 'me'),
    action(3, ActionType.CapTower, 'me')
]

describe('restarting a turn', () => {
    it('takes back the build and the cap after it', () => {
        expect(turnRestart(history, 0, history[3])).toEqual({
            target: history[2],
            undoneCount: 2
        })
    })

    it('is not offered for a build alone, which Undo takes back', () => {
        expect(turnRestart(history.slice(0, 3), 0, history[2])).toBeUndefined()
    })

    it('is not offered when Undo cannot reach the build', () => {
        expect(turnRestart(history, 3, history[3])).toBeUndefined()
    })

    it('stops at the build, not reaching the turn before it of a player passed over', () => {
        const again = [
            ...history,
            action(4, ActionType.Build, 'me'),
            action(5, ActionType.SkipCap, 'me')
        ]
        expect(turnRestart(again, 0, again[5])).toEqual({ target: again[4], undoneCount: 2 })
    })

    it('is not offered with nothing to undo', () => {
        expect(turnRestart(history, history.length, undefined)).toBeUndefined()
    })
})
