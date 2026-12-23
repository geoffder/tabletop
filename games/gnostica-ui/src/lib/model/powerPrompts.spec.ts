import { describe, expect, it } from 'vitest'
import { PowerKind } from '@tabletop/gnostica'
import { boardPrompt, orCard } from '@tabletop/card-territory-ui'
import { POWER_PROMPTS } from './powerPrompts.js'

describe('a prompt for board targets or a card', () => {
    it('leaves out the verb both share', () => {
        expect(orCard('shrink a pyramid', 'shrink the Queen of Cups into a card from hand')).toBe(
            'shrink a pyramid, or the Queen of Cups into a card from hand'
        )
    })

    it('keeps a verb of its own', () => {
        expect(orCard('add a pyramid', 'lay a card from hand on the wasteland')).toBe(
            'add a pyramid, or lay a card from hand on the wasteland'
        )
    })
})

describe("what the board's marks ask", () => {
    const sword = POWER_PROMPTS[PowerKind.Sword]

    it('names pyramids or territories alone where only those are marked', () => {
        expect(boardPrompt(sword, { pyramids: true, territories: false })).toBe('shrink a pyramid')
        expect(boardPrompt(sword, { pyramids: false, territories: true })).toBe(
            'shrink a territory'
        )
        expect(boardPrompt(sword, { pyramids: true, territories: true })).toBe(
            'shrink a pyramid or territory'
        )
    })

    it('names the one territory marked', () => {
        expect(
            boardPrompt(sword, { pyramids: true, territories: true, named: 'the Queen of Cups' })
        ).toBe('shrink a pyramid or the Queen of Cups')
        expect(boardPrompt(sword, { pyramids: false, territories: true, named: 'The Fool' })).toBe(
            'shrink The Fool'
        )
    })

    it('says destroy of what is at its lowest level', () => {
        const pips = { named: 'the Eight of Discs', lowestTerritory: true }
        expect(boardPrompt(sword, { pyramids: false, territories: true, ...pips })).toBe(
            'destroy the Eight of Discs'
        )
        expect(boardPrompt(sword, { pyramids: true, territories: true, ...pips })).toBe(
            'shrink a pyramid or destroy the Eight of Discs'
        )
        expect(
            boardPrompt(sword, { pyramids: true, territories: true, lowestPyramids: true, ...pips })
        ).toBe('destroy a pyramid or the Eight of Discs')
        expect(
            boardPrompt(sword, { pyramids: true, territories: false, lowestPyramids: true })
        ).toBe('destroy a pyramid')
        const disc = POWER_PROMPTS[PowerKind.Disc]
        expect(boardPrompt(disc, { pyramids: true, territories: true, ...pips })).toBe(
            'grow a pyramid or the Eight of Discs'
        )
    })
})
