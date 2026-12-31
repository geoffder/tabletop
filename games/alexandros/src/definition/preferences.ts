import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const AlexandrosPreferences = Type.Object(
    {
        // What each closed province is worth, on the map.
        showValues: Type.Boolean(),
        showPlaceNames: Type.Boolean()
    },
    { additionalProperties: false }
)

export const AlexandrosPreferenceDefinition = {
    title: {
        schema: AlexandrosPreferences,
        defaults: { showValues: true, showPlaceNames: true },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof AlexandrosPreferences>
