import { expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import { fanOf } from './fan.js'

const CARD = 54

it.each([377, 344, 304])('a full hand fits a width of %i', (width) => {
    const card = Math.min(62, Math.max(44, width * 0.142))
    const fan = fanOf([false, false, false, false, true, false, false, false], width, card)
    const [first, last] = [fan[0], fan.at(-1)]
    assertExists(first, 'There is a first card')
    assertExists(last, 'There is a last card')
    expect(first.x - card / 2).toBeGreaterThanOrEqual(0)
    expect(last.x + card / 2).toBeLessThanOrEqual(width)
    expect(first.turn).toBeLessThan(0)
    expect(last.turn).toBeCloseTo(-first.turn)
})

it('keeps two alike together and a lone card upright', () => {
    const [one, two, three] = fanOf([false, true, false], 400, CARD)
    assertExists(one, 'A card')
    assertExists(two, 'Its double')
    assertExists(three, 'Another')
    expect(two.x - one.x).toBeLessThan((three.x - two.x) / 4)
    expect(fanOf([false], 400, CARD)).toEqual([{ x: 200, y: 0, turn: 0 }])
})
