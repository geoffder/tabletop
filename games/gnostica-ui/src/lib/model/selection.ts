import {
    clearStagedSelectionAtOrAfter,
    getStagedSelectionValue,
    pushStagedSelectionValue,
    setStagedSelectionValue,
    type StagedSelectionSource,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { Facing } from '@tabletop/gnostica'
import type { SuitKind } from './useChoices.js'

// A power's use, or an option on the board, chosen in stages: the suit the Magician's power is used
// as, the minion acting, what it acts on (a pyramid or a space), which of the things it could do there, and the way a pyramid of the
// player's own is turned. An option needs only its target and a turn.
export type PlaySelectionValues = {
    suit: SuitKind
    minion: number
    // A card that could go to several spaces, picked before the space: the board then marks
    // only its spaces.
    card: number
    target: string
    choice: string
    // After the first half of a shortcut: the minion using the second power, and the use
    // that finishes it.
    partner: number
    finish: string
    // The minion credited with a suit power's use, where several could have done it and the
    // Star Wheel's bonus would follow the one credited.
    credit: number
    facing: Facing
}

export type PlaySelection = StagedSelectionState<PlaySelectionValues>

export const PlayStageOrder = [
    'suit',
    'minion',
    'card',
    'target',
    'choice',
    'partner',
    'finish',
    'credit',
    'facing'
] as const satisfies readonly (keyof PlaySelectionValues)[]
type MissingPlayStages = Exclude<keyof PlaySelectionValues, (typeof PlayStageOrder)[number]>
const playStageCoverage: MissingPlayStages extends never ? true : never = true
void playStageCoverage

export function chosenSuit(selection: PlaySelection): SuitKind | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'suit'>(selection, 'suit')
}

export function withSuit(selection: PlaySelection, suit: SuitKind): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'suit', suit, 'manual')
}

// Only the suit chosen, whatever was chosen after it let go.
export function withoutUse(selection: PlaySelection): PlaySelection {
    return clearStagedSelectionAtOrAfter(selection, PlayStageOrder, 'minion')
}

export function chosenMinion(selection: PlaySelection): number | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'minion'>(selection, 'minion')
}

export function chosenCard(selection: PlaySelection): number | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'card'>(selection, 'card')
}

export function withCard(selection: PlaySelection, card: number): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'card', card, 'manual')
}

export function withoutCard(selection: PlaySelection): PlaySelection {
    return clearStagedSelectionAtOrAfter(selection, PlayStageOrder, 'card')
}

export function chosenTarget(selection: PlaySelection): string | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'target'>(selection, 'target')
}

export function chosenChoice(selection: PlaySelection): string | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'choice'>(selection, 'choice')
}

export function chosenPartner(selection: PlaySelection): number | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'partner'>(selection, 'partner')
}

export function chosenFinish(selection: PlaySelection): string | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'finish'>(selection, 'finish')
}

export function chosenCredit(selection: PlaySelection): number | undefined {
    return getStagedSelectionValue<PlaySelectionValues, 'credit'>(selection, 'credit')
}

export function withCredit(selection: PlaySelection, credit: number): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'credit', credit, 'manual')
}

export function withPartner(
    selection: PlaySelection,
    partner: number,
    source: StagedSelectionSource
): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'partner', partner, source)
}

export function withFinish(selection: PlaySelection, finish: string): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'finish', finish, 'manual')
}

export function withMinion(
    selection: PlaySelection,
    minion: number,
    source: StagedSelectionSource
): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'minion', minion, source)
}

export function withTarget(selection: PlaySelection, target: string): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'target', target, 'manual')
}

export function withChoice(
    selection: PlaySelection,
    choice: string,
    source: StagedSelectionSource
): PlaySelection {
    return setStagedSelectionValue(selection, PlayStageOrder, 'choice', choice, source)
}

// Cards picked one tap at a time: discards before a draw, bid cards taken back, cards drawn from
// the discard pile. Each tap is its own Undo step.
export type PickSelectionValues = {
    picks: number[]
    // How many cards to draw, where fewer than would fill the hand.
    count: number
}

export type PickSelection = StagedSelectionState<PickSelectionValues>

export const PickStageOrder = [
    'picks',
    'count'
] as const satisfies readonly (keyof PickSelectionValues)[]

export function chosenPicks(selection: PickSelection): number[] {
    return getStagedSelectionValue<PickSelectionValues, 'picks'>(selection, 'picks') ?? []
}

export function withPicks(selection: PickSelection, picks: number[]): PickSelection {
    return pushStagedSelectionValue(selection, PickStageOrder, 'picks', picks)
}

export function chosenCount(selection: PickSelection): number | undefined {
    return getStagedSelectionValue<PickSelectionValues, 'count'>(selection, 'count')
}

export function withCount(selection: PickSelection, count: number): PickSelection {
    return setStagedSelectionValue(selection, PickStageOrder, 'count', count, 'manual')
}

// The discard-and-draw panel opened as a turn's option, before any card is picked.
export type DrawSelectionValues = { open: true }
export type DrawSelection = StagedSelectionState<DrawSelectionValues>
export const DrawStageOrder = ['open'] as const satisfies readonly (keyof DrawSelectionValues)[]

export function isDrawOpen(selection: DrawSelection): boolean {
    return getStagedSelectionValue<DrawSelectionValues, 'open'>(selection, 'open') === true
}

export function opened(selection: DrawSelection): DrawSelection {
    return setStagedSelectionValue(selection, DrawStageOrder, 'open', true, 'manual')
}
