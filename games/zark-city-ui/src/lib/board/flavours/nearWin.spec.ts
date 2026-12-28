import { describe, expect, it } from 'vitest'
import { cardLayout, TILTED_VIEW } from '@tabletop/card-territory-ui'
import { HydratedZarkCityGameState, ZarkCityGameStateValidator } from '@tabletop/zark-city'
import { nearWinFrames } from './nearWin.js'
import scenario from '../../../scenarios/near-a-win.json' with { type: 'json' }

// Alice, the first colour, on `held` of the Five, Six and Seven of Hearts, in a row.
function framesFor(viewer: number | undefined, held: readonly number[]) {
    const state: unknown = {
        ...scenario.state,
        board: {
            territories: [30, 31, 32].map((cardId, x) => ({ x, y: 0, cardId })),
            pyramids: held.map((x) => ({ id: x, x, y: 0 }))
        }
    }
    if (!ZarkCityGameStateValidator.Check(state)) throw Error('The position is a game state')
    const hydrated = new HydratedZarkCityGameState(state)
    return nearWinFrames(hydrated, viewer, cardLayout(true), TILTED_VIEW)
}

describe('a power block an opponent is a card short of', () => {
    it('is framed for the others, not for the one who holds it', () => {
        expect(framesFor(1, [0, 1]).length).toBeGreaterThan(5)
        expect(framesFor(undefined, [0, 1])).toEqual(framesFor(1, [0, 1]))
        expect(framesFor(0, [0, 1])).toEqual([])
    })

    it('is left alone while they hold but one of its cards', () => {
        expect(framesFor(1, [0])).toEqual([])
    })
})
