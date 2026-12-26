import { describe, expect, it } from 'vitest'
import { PowerKind, type PowerUse, UseKind } from '@tabletop/gnostica'
import { boardPrompt, orCard } from '@tabletop/card-territory-ui'
import { howPrompt, POWER_PROMPTS, promptsFor } from './powerPrompts.js'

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

describe('a power that acts on a minion or on what it targets', () => {
    const PIECES = { pyramids: true, territories: false }
    const asked = (
        kind: PowerKind,
        marked: Parameters<typeof boardPrompt>[1],
        minionFirst = false
    ) => boardPrompt(promptsFor(kind, minionFirst, []), marked)

    it('names a minion alone where nothing it targets is marked', () => {
        expect(asked(PowerKind.Rod, { ...PIECES, minions: true })).toBe('move a minion')
        expect(asked(PowerKind.OrientTarget, { ...PIECES, minions: true }, true)).toBe(
            'turn your minion'
        )
    })

    it('names what is targeted, a pyramid, a territory or both', () => {
        const all = { pyramids: true, territories: true, minions: true, others: true }
        expect(asked(PowerKind.Relocate, all)).toBe(
            'send a minion, or a pyramid or territory a minion targets'
        )
        expect(asked(PowerKind.Relocate, { ...all, others: false }, true)).toBe(
            'send your minion, or a territory it targets'
        )
        expect(asked(PowerKind.Rod, { ...all, territories: false })).toBe(
            'move a minion, or push a pyramid a minion targets'
        )
        expect(asked(PowerKind.Rod, { ...PIECES, others: true }, true)).toBe(
            'push a pyramid your minion targets'
        )
    })
})

describe('a power that could be used several ways', () => {
    const grow: PowerUse = { kind: UseKind.GrowPyramid, minionIds: [0], pieceId: 0 }

    it('names only the ways on offer', () => {
        expect(promptsFor(PowerKind.Any, false, [grow]).target).toBe('use a disc')
        expect(promptsFor(PowerKind.Cup, false, []).target).toBe('add a pyramid')
    })

    it('asks which of a pyramid and the territory under it a sword strikes', () => {
        const pyramid: PowerUse = {
            kind: UseKind.AttackPyramid,
            minionIds: [0],
            pieceId: 20,
            damage: 1
        }
        const territory: PowerUse = {
            kind: UseKind.AttackTerritory,
            minionIds: [0],
            x: 0,
            y: 0,
            damage: 1
        }
        const asks = promptsFor(PowerKind.Sword, false, [])
        expect(howPrompt(asks, [pyramid, pyramid])).toBe('shrink how far?')
        expect(howPrompt(asks, [pyramid, territory])).toBe('choose what to do')
    })
})
