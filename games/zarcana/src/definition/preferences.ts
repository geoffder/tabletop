import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'
import {
    MINION_DEFAULTS,
    MINION_PREFERENCES,
    TABLE_VIEW_DEFAULTS,
    TABLE_VIEW_PREFERENCES
} from '@tabletop/card-territory'

export { COIN_SIZE_RANGE } from '@tabletop/card-territory'

// The view of the table each player picks for themselves, and how they choose the minion using a
// power: the shared card-territory settings.
export const ZarcanaPreferences = Type.Object(
    { ...TABLE_VIEW_PREFERENCES, ...MINION_PREFERENCES },
    { additionalProperties: false }
)

export const ZarcanaPreferenceDefinition = {
    title: {
        schema: ZarcanaPreferences,
        defaults: { ...TABLE_VIEW_DEFAULTS, ...MINION_DEFAULTS },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof ZarcanaPreferences>
