import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KingIsDeadGameStateValidator } from '@tabletop/king-is-dead'

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')
const files = readdirSync(FOLDER).filter((name) => name.endsWith('.json'))

describe('the scenarios the harness offers', () => {
    it.each(files)('%s is a position of its own game', (name) => {
        const { game, state, actions } = JSON.parse(readFileSync(join(FOLDER, name), 'utf8'))
        expect(KingIsDeadGameStateValidator.Check(state)).toBe(true)
        expect(game.id).toBe(`scenario-${name.replace(/\.json$/, '')}`)
        expect(state.gameId).toBe(game.id)
        expect(state.actionCount).toBe(actions.length)
    })

    it('are all described', () => {
        const readme = readFileSync(join(FOLDER, 'README.md'), 'utf8')
        for (const name of files) {
            const title = name.replace(/\.json$/, '').replaceAll('-', ' ')
            expect(readme.toLowerCase()).toContain(`**${title}**`)
        }
    })
})
