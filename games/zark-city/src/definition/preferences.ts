import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const ZarkCityPreferences = Type.Object(
    {
        // Looked at from straight above instead of from the near side of the table.
        flatBoard: Type.Boolean(),
        // Tall playing cards laid in a basket weave in place of the deck's square cards.
        tallCards: Type.Boolean(),
        // The table seen from a quarter round, its long way across the screen turned upright.
        turnedBoard: Type.Boolean(),
        // Plain faces, a large number and suit, in place of the pips and court figures.
        minimalFaces: Type.Boolean()
    },
    { additionalProperties: false }
)

export const ZarkCityPreferenceDefinition = {
    title: {
        schema: ZarkCityPreferences,
        defaults: { flatBoard: false, tallCards: false, turnedBoard: false, minimalFaces: false },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof ZarkCityPreferences>
