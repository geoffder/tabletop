import { describe, expect, it } from 'vitest'
import {
    popHighestManualStagedSelection,
    setStagedSelectionValue
} from '@tabletop/frontend-components'
import { ActionCard, CunningCard, Region } from '@tabletop/king-is-dead'
import type { Pick } from './choices.js'
import {
    addPick,
    type KingIsDeadSelection,
    KingIsDeadStageOrder,
    setKingIsDeadSelection
} from './stagedSelection.js'

const moray: Pick = { kind: 'region', region: Region.Moray }
const devon: Pick = { kind: 'region', region: Region.Devon }

const spying = setKingIsDeadSelection(
    setKingIsDeadSelection({}, 'card', CunningCard.Spy),
    'spied',
    'rival'
)
const picked: KingIsDeadSelection = addPick(addPick(spying, moray), devon)

const pop = (selection: KingIsDeadSelection) =>
    popHighestManualStagedSelection(selection, KingIsDeadStageOrder)

describe('the staged choices of a turn', () => {
    it('clears what followed when an earlier choice changes', () => {
        const again = setKingIsDeadSelection(picked, 'spied', 'other')
        expect(again.card?.value).toBe(CunningCard.Spy)
        expect(again.spied?.value).toBe('other')
        expect(again.picks).toBeUndefined()
        const other = setKingIsDeadSelection(picked, 'card', ActionCard.Assemble)
        expect(other).toEqual({ card: { value: ActionCard.Assemble, source: 'manual' } })
    })

    it('takes back one press at a time, the latest first', () => {
        const first = pop(picked)
        expect(first.nextState.picks?.value).toEqual([moray])
        const second = pop(first.nextState)
        expect(second.poppedStage).toBe('picks')
        expect(second.nextState.picks).toBeUndefined()
        const third = pop(second.nextState)
        expect(third.poppedStage).toBe('spied')
        expect(pop(third.nextState).nextState).toEqual({})
    })

    it('lets go of the card and all after it', () => {
        expect(setKingIsDeadSelection(picked, 'card', undefined)).toEqual({})
    })

    it('knows no stage outside the order', () => {
        const order = ['card', 'picks']
        expect(() => setStagedSelectionValue({}, order, 'notAStage', 1, 'manual')).toThrow(
            /does not exist in stage order/
        )
    })
})
