import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'
import {
    MINION_DEFAULTS,
    MINION_PREFERENCES,
    TABLE_VIEW_DEFAULTS,
    TABLE_VIEW_PREFERENCES,
    TAROT_VIEW_DEFAULTS,
    TAROT_VIEW_PREFERENCES
} from '@tabletop/card-territory'

export { COIN_SIZE_RANGE } from '@tabletop/card-territory'

export const GnosticaPreferences = Type.Object(
    { ...TABLE_VIEW_PREFERENCES, ...TAROT_VIEW_PREFERENCES, ...MINION_PREFERENCES },
    { additionalProperties: false }
)

export const GnosticaPreferenceDefinition = {
    title: {
        schema: GnosticaPreferences,
        defaults: { ...TABLE_VIEW_DEFAULTS, ...TAROT_VIEW_DEFAULTS, ...MINION_DEFAULTS },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof GnosticaPreferences>
