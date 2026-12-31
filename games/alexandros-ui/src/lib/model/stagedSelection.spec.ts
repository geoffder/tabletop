import { describe, expect, it } from 'vitest'
import {
    popHighestManualStagedSelection,
    setStagedSelectionValue
} from '@tabletop/frontend-components'
import {
    type AlexandrosSelection,
    AlexandrosStageOrder,
    setAlexandrosSelection
} from './stagedSelection.js'

const planned: AlexandrosSelection = setAlexandrosSelection(
    setAlexandrosSelection(setAlexandrosSelection({}, 'card', 3), 'point', 40),
    'route',
    [1, 34, 40]
)

describe('the staged choices of a turn', () => {
    it('clears what followed when an earlier choice changes', () => {
        const again = setAlexandrosSelection(planned, 'point', 42)
        expect(again.card?.value).toBe(3)
        expect(again.point?.value).toBe(42)
        expect(again.route).toBeUndefined()
    })

    it('steps back one choice at a time', () => {
        const first = popHighestManualStagedSelection(planned, AlexandrosStageOrder)
        expect(first.poppedStage).toBe('route')
        expect(first.nextState.point?.value).toBe(40)
        const second = popHighestManualStagedSelection(first.nextState, AlexandrosStageOrder)
        expect(second.poppedStage).toBe('point')
        expect(second.nextState.card?.value).toBe(3)
    })

    it('lets go of a choice and all after it', () => {
        expect(setAlexandrosSelection(planned, 'card', undefined)).toEqual({})
    })

    it('knows no stage outside the order', () => {
        const order = ['card', 'point']
        expect(() => setStagedSelectionValue({}, order, 'notAStage', 1, 'manual')).toThrow(
            /does not exist in stage order/
        )
    })
})
