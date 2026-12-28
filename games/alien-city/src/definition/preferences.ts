import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const AlienCityPreferences = Type.Object(
    {
        showCoordinates: Type.Boolean(),
        flatBoard: Type.Boolean(),
        showLockedStreets: Type.Boolean(),
        showPlannedStreets: Type.Boolean(),
        showValues: Type.Boolean(),
        looneyEmblems: Type.Boolean(),
        spotlight: Type.Boolean()
    },
    { additionalProperties: false }
)

export const AlienCityPreferenceDefinition = {
    title: {
        schema: AlienCityPreferences,
        defaults: {
            showCoordinates: true,
            flatBoard: false,
            showLockedStreets: true,
            showPlannedStreets: false,
            showValues: true,
            looneyEmblems: false,
            spotlight: false
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof AlienCityPreferences>
