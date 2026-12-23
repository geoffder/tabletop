import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'
import { TABLE_VIEW_DEFAULTS, TABLE_VIEW_PREFERENCES } from '@tabletop/card-territory'

export { COIN_SIZE_RANGE } from '@tabletop/card-territory'

// The view of the table each player picks for themselves: the shared card-territory settings.
export const ZarcanaPreferences = Type.Object(
    { ...TABLE_VIEW_PREFERENCES },
    { additionalProperties: false }
)

export const ZarcanaPreferenceDefinition = {
    title: {
        schema: ZarcanaPreferences,
        defaults: { ...TABLE_VIEW_DEFAULTS },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof ZarcanaPreferences>
