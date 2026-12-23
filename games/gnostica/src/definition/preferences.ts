import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'
import { TABLE_VIEW_DEFAULTS, TABLE_VIEW_PREFERENCES } from '@tabletop/card-territory'

export { COIN_SIZE_RANGE } from '@tabletop/card-territory'

export const GnosticaPreferences = Type.Object(
    {
        ...TABLE_VIEW_PREFERENCES,
        // A power's targets offered at once, every pyramid and territory the viewer's minions
        // reach, the minion acting picked for them; otherwise the minion is chosen first.
        autoMinions: Type.Boolean()
    },
    { additionalProperties: false }
)

export const GnosticaPreferenceDefinition = {
    title: {
        schema: GnosticaPreferences,
        defaults: { ...TABLE_VIEW_DEFAULTS, autoMinions: false },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof GnosticaPreferences>
