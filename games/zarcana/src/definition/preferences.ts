import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

export const ZarcanaPreferences = Type.Object(
    {
        // Looked at from straight above instead of from the near side of the table.
        flatBoard: Type.Boolean(),
        // Square tiles in place of tarot-shaped cards, for a more compact board.
        squareCards: Type.Boolean(),
        // The table seen from a quarter round, its long way across the screen turned upright.
        turnedBoard: Type.Boolean()
    },
    { additionalProperties: false }
)

export const ZarcanaPreferenceDefinition = {
    title: {
        schema: ZarcanaPreferences,
        defaults: { flatBoard: false, squareCards: false, turnedBoard: false },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof ZarcanaPreferences>
