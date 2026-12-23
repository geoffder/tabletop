import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const MinoaPreferences = Type.Object(
    {
        showCoordinates: Type.Boolean(),
        turned: Type.Boolean()
    },
    { additionalProperties: false }
)

export const MinoaPreferenceDefinition = {
    title: {
        schema: MinoaPreferences,
        defaults: {
            showCoordinates: true,
            turned: false
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof MinoaPreferences>
