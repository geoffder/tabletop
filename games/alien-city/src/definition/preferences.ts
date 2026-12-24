import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const AlienCityPreferences = Type.Object(
    {
        showCoordinates: Type.Boolean(),
        flatBoard: Type.Boolean(),
        showStreets: Type.Boolean(),
        showValues: Type.Boolean()
    },
    { additionalProperties: false }
)

export const AlienCityPreferenceDefinition = {
    title: {
        schema: AlienCityPreferences,
        defaults: {
            showCoordinates: true,
            flatBoard: false,
            showStreets: false,
            showValues: true
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof AlienCityPreferences>
