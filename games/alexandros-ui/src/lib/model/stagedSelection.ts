import {
    clearStagedSelectionAtOrAfter,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { CardId, Emblem, PointId, SpaceId } from '@tabletop/alexandros'

// A march: its card, the point where Alexander stops, and the way there once the player has
// changed it. Or a province: any of its spaces, where guards are to stand and the cards its
// governor would keep, both once the player has changed them. Or the emblem to levy taxes with.
export type AlexandrosSelectionValues = {
    card: CardId
    point: PointId
    route: readonly PointId[]
    province: SpaceId
    guards: readonly SpaceId[]
    given: readonly CardId[]
    levy: Emblem | 'open'
}

export type AlexandrosSelection = StagedSelectionState<AlexandrosSelectionValues>

export const AlexandrosStageOrder = [
    'card',
    'point',
    'route',
    'province',
    'guards',
    'given',
    'levy'
] as const satisfies readonly (keyof AlexandrosSelectionValues)[]

type MissingStages = Exclude<keyof AlexandrosSelectionValues, (typeof AlexandrosStageOrder)[number]>
const stageCoverage: MissingStages extends never ? true : never = true
void stageCoverage

export function setAlexandrosSelection<TStage extends keyof AlexandrosSelectionValues>(
    selection: AlexandrosSelection,
    stage: TStage,
    value: AlexandrosSelectionValues[TStage] | undefined
): AlexandrosSelection {
    return value === undefined
        ? clearStagedSelectionAtOrAfter<AlexandrosSelectionValues, TStage>(
              selection,
              AlexandrosStageOrder,
              stage
          )
        : setStagedSelectionValue<AlexandrosSelectionValues, TStage>(
              selection,
              AlexandrosStageOrder,
              stage,
              value,
              'manual'
          )
}
