import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const FendoPreferences = Type.Object(
    {
        showCoordinates: Type.Boolean(),
        flatBoard: Type.Boolean(),
        quarterTurns: Type.Integer({ minimum: 0, maximum: 3 }),
        showAreas: Type.Boolean()
    },
    { additionalProperties: false }
)

export const FendoPreferenceDefinition = {
    title: {
        schema: FendoPreferences,
        defaults: {
            showCoordinates: true,
            flatBoard: false,
            quarterTurns: 0,
            showAreas: true
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof FendoPreferences>
