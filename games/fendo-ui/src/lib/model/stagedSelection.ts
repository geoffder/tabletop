import {
    clearStagedSelectionAtOrAfter,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { PawnId } from '@tabletop/fendo'

// The pawn chosen, by id: one of yours on the board, to move or fence beside, or the next pawn of
// your reserve, to place.
export type FendoSelectionValues = {
    pawn: PawnId
}

export type FendoSelection = StagedSelectionState<FendoSelectionValues>

export const FendoStageOrder = ['pawn'] as const satisfies readonly (keyof FendoSelectionValues)[]

type MissingStages = Exclude<keyof FendoSelectionValues, (typeof FendoStageOrder)[number]>
const stageCoverage: MissingStages extends never ? true : never = true
void stageCoverage

export function setFendoSelection<TStage extends keyof FendoSelectionValues>(
    selection: FendoSelection,
    stage: TStage,
    value: FendoSelectionValues[TStage] | undefined
): FendoSelection {
    return value === undefined
        ? clearStagedSelectionAtOrAfter<FendoSelectionValues, TStage>(
              selection,
              FendoStageOrder,
              stage
          )
        : setStagedSelectionValue<FendoSelectionValues, TStage>(
              selection,
              FendoStageOrder,
              stage,
              value,
              'manual'
          )
}
