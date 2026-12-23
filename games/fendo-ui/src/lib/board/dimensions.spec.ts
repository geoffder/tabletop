import { describe, expect, it } from 'vitest'
import { DIMENSIONS, RIM } from './dimensions.js'
import * as rendered from '../../../scripts/looks/dimensions.mjs'

describe('The board view', () => {
    it('measures the board and pieces as the looks were rendered', () => {
        expect(DIMENSIONS).toEqual(rendered.DIMENSIONS)
        expect(RIM).toBe(rendered.RIM)
    })
})
