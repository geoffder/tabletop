import {
    clearStagedSelectionAtOrAfter,
    pushStagedSelectionValue,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { Card } from '@tabletop/king-is-dead'
import type { Pick } from './choices.js'

// A card, whose latest card it copies if it is the spy, and then one press after another.
export type KingIsDeadSelectionValues = {
    card: Card
    spied: string
    picks: readonly Pick[]
}

export type KingIsDeadSelection = StagedSelectionState<KingIsDeadSelectionValues>

export const KingIsDeadStageOrder = [
    'card',
    'spied',
    'picks'
] as const satisfies readonly (keyof KingIsDeadSelectionValues)[]

type MissingStages = Exclude<keyof KingIsDeadSelectionValues, (typeof KingIsDeadStageOrder)[number]>
const stageCoverage: MissingStages extends never ? true : never = true
void stageCoverage

export function setKingIsDeadSelection<TStage extends 'card' | 'spied'>(
    selection: KingIsDeadSelection,
    stage: TStage,
    value: KingIsDeadSelectionValues[TStage] | undefined
): KingIsDeadSelection {
    return value === undefined
        ? clearStagedSelectionAtOrAfter<KingIsDeadSelectionValues, TStage>(
              selection,
              KingIsDeadStageOrder,
              stage
          )
        : setStagedSelectionValue<KingIsDeadSelectionValues, TStage>(
              selection,
              KingIsDeadStageOrder,
              stage,
              value,
              'manual'
          )
}

// Each pick is a press of its own, which Undo takes back alone.
export function addPick(selection: KingIsDeadSelection, pick: Pick): KingIsDeadSelection {
    return pushStagedSelectionValue<KingIsDeadSelectionValues, 'picks'>(
        selection,
        KingIsDeadStageOrder,
        'picks',
        [...(selection.picks?.value ?? []), pick]
    )
}
