import { describe, expect, it } from 'vitest'
import { setStagedSelectionValue } from '@tabletop/frontend-components'
import { FendoStageOrder, setFendoSelection } from './stagedSelection.js'

describe('the pawn chosen', () => {
    it('is a manual stage that Undo can pop, and clearing it empties the selection', () => {
        const chosen = setFendoSelection({}, 'pawn', 3)
        expect(chosen.pawn).toEqual({ value: 3, source: 'manual' })
        expect(setFendoSelection(chosen, 'pawn', undefined)).toEqual({})
    })

    it('has no stage outside its order', () => {
        expect(() =>
            setStagedSelectionValue<Record<string, number>, string>(
                {},
                FendoStageOrder,
                'notAStage',
                1,
                'manual'
            )
        ).toThrow(/does not exist in stage order/)
    })
})
