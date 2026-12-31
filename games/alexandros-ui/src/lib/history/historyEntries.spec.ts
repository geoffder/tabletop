import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type GameAction, Visibility } from '@tabletop/common'
import { AlexandrosRuntime } from '@tabletop/alexandros'
import { historyEntries } from './historyEntries.js'
import { lastTurn } from './lastTurn.js'

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')
const actions: GameAction[] = JSON.parse(
    readFileSync(join(FOLDER, 'finished-game.json'), 'utf8')
).actions.map((action: { createdAt: string }) => ({
    ...action,
    createdAt: new Date(action.createdAt)
}))

describe('the history of a game', () => {
    const entries = historyEntries(actions)

    it('has an entry for each turn, begun by its march', () => {
        const marches = actions.filter((action) => action.type === 'march')
        expect(entries).toHaveLength(marches.length)
        for (const entry of entries) {
            expect(entry.kind === 'turn' && entry.steps[0]?.kind).toBe('march')
        }
    })

    it('covers every action once, cards turned up included', () => {
        let next = 0
        for (const { firstIndex, lastIndex } of entries) {
            expect(firstIndex).toBe(next)
            next = lastIndex + 1
        }
        expect(next).toBe(actions.length)
    })

    it('starts an entry of its own when the list begins in the middle of a turn', () => {
        const middle = actions.findIndex((action) => action.type === 'march') + 1
        const [first] = historyEntries(actions.slice(middle))
        expect(first?.kind === 'turn' && first.steps[0]?.kind).not.toBe('march')
    })

    it('names no card another player drew', () => {
        const spectator: Visibility.Perspective = { kind: 'spectator' }
        const seen = actions.map((action) =>
            AlexandrosRuntime.visibility.actions.project(action, spectator)
        )
        const draws = historyEntries(seen).flatMap((entry) =>
            entry.kind === 'turn' ? entry.steps.filter((step) => step.kind === 'draw') : []
        )
        expect(draws.length).toBeGreaterThan(0)
        for (const draw of draws) expect(draw).toEqual({ kind: 'draw' })
    })

    it('knows the walls of the latest march', () => {
        const last = actions.findLastIndex((action) => action.type === 'march')
        expect(lastTurn(actions).walls.length).toBeGreaterThan(0)
        expect(lastTurn(actions.slice(0, last)).walls).not.toEqual(lastTurn(actions).walls)
        expect(lastTurn([]).walls).toEqual([])
    })
})
