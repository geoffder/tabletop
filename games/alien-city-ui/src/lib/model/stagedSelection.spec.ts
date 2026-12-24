import { describe, expect, it } from 'vitest'
import {
    popHighestManualStagedSelection,
    setStagedSelectionValue
} from '@tabletop/frontend-components'
import { AlienCityStageOrder, setAlienCitySelection } from './stagedSelection.js'

describe('the structure to build and the lot for it', () => {
    it('choosing another structure lets go of the lot picked for the last', () => {
        const picked = setAlienCitySelection(
            setAlienCitySelection({}, 'structure', 'tower-red'),
            'lot',
            12
        )
        expect(picked.lot).toEqual({ value: 12, source: 'manual' })
        const other = setAlienCitySelection(picked, 'structure', 'dome-blue')
        expect(other).toEqual({ structure: { value: 'dome-blue', source: 'manual' } })
    })

    it('Undo pops the lot before the structure', () => {
        const picked = setAlienCitySelection(
            setAlienCitySelection({}, 'structure', 'tower-red'),
            'lot',
            12
        )
        const once = popHighestManualStagedSelection(picked, AlienCityStageOrder).nextState
        expect(once).toEqual({ structure: { value: 'tower-red', source: 'manual' } })
        expect(popHighestManualStagedSelection(once, AlienCityStageOrder).nextState).toEqual({})
    })

    it('clearing the structure empties the selection', () => {
        const chosen = setAlienCitySelection({}, 'structure', 'tower-red')
        expect(setAlienCitySelection(chosen, 'structure', undefined)).toEqual({})
    })

    it('has no stage outside its order', () => {
        expect(() =>
            setStagedSelectionValue<Record<string, number>, string>(
                {},
                AlienCityStageOrder,
                'notAStage',
                1,
                'manual'
            )
        ).toThrow(/does not exist in stage order/)
    })
})
