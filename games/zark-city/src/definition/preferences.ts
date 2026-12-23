import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'
import { TABLE_VIEW_DEFAULTS, TABLE_VIEW_PREFERENCES } from '@tabletop/card-territory'

// The view of the table each player picks for themselves: the shared card-territory settings.
// The deck's cards are square, so the board starts with them square.
export const ZarkCityPreferences = Type.Object(
    { ...TABLE_VIEW_PREFERENCES },
    { additionalProperties: false }
)

export const ZarkCityPreferenceDefinition = {
    title: {
        schema: ZarkCityPreferences,
        defaults: { ...TABLE_VIEW_DEFAULTS, squareCards: true },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof ZarkCityPreferences>
