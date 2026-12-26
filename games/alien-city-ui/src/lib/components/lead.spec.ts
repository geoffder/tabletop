import { describe, expect, it } from 'vitest'
import { leadOf } from './lead.js'

describe('leadOf', () => {
    it('is how far the leader is ahead of the next best', () => {
        expect(leadOf([68, 15], 0)).toBe(53)
    })

    it('is none for a player behind', () => {
        expect(leadOf([68, 15], 1)).toBe(0)
    })

    it('is none for players level', () => {
        expect(leadOf([20, 20], 0)).toBe(0)
        expect(leadOf([20, 20], 1)).toBe(0)
    })
})
