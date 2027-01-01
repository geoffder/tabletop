import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType, isPlayCard, isSummonFollower, REGIONS } from '@tabletop/king-is-dead'
import { historyEntries, latestPlay } from './historyEntries.js'
import { turnRestart } from './turnRestart.js'

const FILE = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios/coronation.json')
const { actions }: { actions: GameAction[] } = JSON.parse(readFileSync(FILE, 'utf8'))

describe('the history of a whole game', () => {
    const entries = historyEntries(actions)

    it('tells every action once, in order', () => {
        let next = 0
        for (const { firstIndex, lastIndex } of entries) {
            expect(firstIndex).toBe(next)
            next = lastIndex + 1
        }
        expect(next).toBe(actions.length)
    })

    it('joins each summons to its card', () => {
        const turns = entries.filter((entry) => entry.kind === 'turn')
        expect(turns).toHaveLength(actions.filter(isPlayCard).length)
        expect(turns.every(({ play, summon }) => play && summon)).toBe(true)
    })

    it('numbers the struggles', () => {
        const struggles = entries.filter((entry) => entry.kind === 'struggle')
        expect(struggles.map(({ place }) => place)).toEqual(REGIONS.map((_, index) => index + 1))
    })

    it('gives a summons whose card is not in the list a line of its own', () => {
        const from = actions.findIndex(isSummonFollower)
        const [first] = historyEntries(actions.slice(from), 2)
        expect(first).toMatchObject({ kind: 'turn', firstIndex: 0 })
        expect(first).not.toHaveProperty('play')
    })
})

it('shows the latest card only until a region is decided', () => {
    const played = actions.findLastIndex(isPlayCard)
    expect(latestPlay(actions.slice(0, played + 1))).toBeDefined()
    expect(latestPlay(actions)).toBeUndefined()
})

describe('Restart turn', () => {
    const act = (id: string, type: ActionType, playerId: string): GameAction => ({
        id,
        gameId: 'game',
        source: ActionSource.User,
        playerId,
        type
    })
    const card = act('card', ActionType.PlayCard, 'me')
    const summons = act('summons', ActionType.SummonFollower, 'me')

    it('takes back a card with its summons', () => {
        expect(turnRestart([card, summons], 0, summons)).toEqual({ target: card, undoneCount: 2 })
    })

    it('is not offered where Undo would do as much, or cannot reach', () => {
        expect(turnRestart([card], 0, card)).toBeUndefined()
        expect(turnRestart([card, summons], 1, summons)).toBeUndefined()
        const pass = act('pass', ActionType.Pass, 'me')
        expect(turnRestart([card, summons, pass], 0, pass)).toBeUndefined()
    })
})
