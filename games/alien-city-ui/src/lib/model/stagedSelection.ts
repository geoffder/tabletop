import {
    clearStagedSelectionAtOrAfter,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { Lot, StructureId } from '@tabletop/alien-city'

// The kind and guild of structure to build, as `tower-red`; the lot a touch has picked to build it
// on, shown as it would stand before a second touch builds it; and the tower a touch has picked to
// cap, likewise.
export type AlienCitySelectionValues = {
    structure: string
    lot: Lot
    tower: StructureId
}

export type AlienCitySelection = StagedSelectionState<AlienCitySelectionValues>

export const AlienCityStageOrder = [
    'structure',
    'lot',
    'tower'
] as const satisfies readonly (keyof AlienCitySelectionValues)[]

type MissingStages = Exclude<keyof AlienCitySelectionValues, (typeof AlienCityStageOrder)[number]>
const stageCoverage: MissingStages extends never ? true : never = true
void stageCoverage

export function setAlienCitySelection<TStage extends keyof AlienCitySelectionValues>(
    selection: AlienCitySelection,
    stage: TStage,
    value: AlienCitySelectionValues[TStage] | undefined
): AlienCitySelection {
    return value === undefined
        ? clearStagedSelectionAtOrAfter<AlienCitySelectionValues, TStage>(
              selection,
              AlienCityStageOrder,
              stage
          )
        : setStagedSelectionValue<AlienCitySelectionValues, TStage>(
              selection,
              AlienCityStageOrder,
              stage,
              value,
              'manual'
          )
}
