import { describe, expect, it } from 'vitest'
import type { GameAction } from '@tabletop/common'
import { ActionType, UseKind } from '@tabletop/gnostica'
import { changesBoard, historyEntries, historySections, type TurnEntry } from './historyEntries.js'

let counter = 0
function action(type: ActionType, factionId?: number): GameAction {
    counter += 1
    return { id: `a${counter}`, type, factionId } as unknown as GameAction
}

// A turn of `factionId`: the actions given, then End turn.
function turn(factionId: number, ...types: ActionType[]): GameAction[] {
    return [...types, ActionType.EndTurn].map((type) => action(type, factionId))
}

function shape(actions: GameAction[]) {
    return historyEntries(actions).map((entry) =>
        entry.kind === 'round'
            ? `round ${entry.round}`
            : entry.kind === 'turn'
              ? `turn ${entry.factionId} ${entry.firstIndex}-${entry.lastIndex}${entry.ended ? '' : ' open'}`
              : `note ${entry.action.type}`
    )
}

describe('historyEntries', () => {
    it('groups each turn from its first action to its End turn, and starts a round when a colour plays again', () => {
        const actions = [
            action(ActionType.Bid, 0),
            action(ActionType.Bid, 1),
            action(ActionType.RevealBids),
            ...turn(1, ActionType.PlayCard, ActionType.UsePower),
            ...turn(0, ActionType.DrawCards),
            ...turn(1, ActionType.Orient),
            action(ActionType.PlayCard, 0)
        ]
        expect(shape(actions)).toEqual([
            'note bid',
            'note bid',
            'note revealBids',
            'round 1',
            'turn 1 3-5',
            'turn 0 6-7',
            'round 2',
            'turn 1 8-9',
            'turn 0 10-10 open'
        ])
    })

    it('lists rounds newest first, each with its own entries newest first, after the setting up', () => {
        const actions = [
            action(ActionType.RevealBids),
            ...turn(0, ActionType.DrawCards),
            ...turn(1, ActionType.DrawCards),
            ...turn(0, ActionType.DrawCards)
        ]
        const sections = historySections(historyEntries(actions)).map((section) => ({
            title: section.title,
            entries: section.entries.map((entry) =>
                entry.kind === 'turn' ? `turn ${entry.factionId}` : 'note'
            )
        }))
        expect(sections).toEqual([
            { title: 'Round 2', entries: ['turn 0'] },
            { title: 'Round 1', entries: ['turn 1', 'turn 0'] },
            { title: 'Setting up', entries: ['note'] }
        ])
    })

    it('replays only a turn that did something on the board', () => {
        const uses = (kind: UseKind) => {
            const actions = turn(1, ActionType.PlayCard, ActionType.UsePower)
            Object.assign(actions[1]!, { use: { kind } })
            return actions
        }
        const [drew, activated, traded, moved, turned] = [
            turn(0, ActionType.DrawCards),
            turn(0, ActionType.ActivateCard, ActionType.SkipPower),
            uses(UseKind.Trade),
            uses(UseKind.Move),
            turn(0, ActionType.Orient)
        ].map((actions) => historyEntries(actions).find((entry) => entry.kind === 'turn'))
        expect(changesBoard(drew as TurnEntry)).toBe(false)
        expect(changesBoard(activated as TurnEntry)).toBe(false)
        expect(changesBoard(traded as TurnEntry)).toBe(false)
        expect(changesBoard(moved as TurnEntry)).toBe(true)
        expect(changesBoard(turned as TurnEntry)).toBe(true)
    })
})
